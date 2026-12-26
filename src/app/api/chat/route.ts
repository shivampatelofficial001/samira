import { isOwnerSession } from "@/lib/validation";
import { buildOwnerGithubTools } from "@/lib/agents/github-tools";
import { after, NextResponse } from "next/server";
import { stepCountIs, streamText } from "ai";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import {
  conversations,
  messages as messagesTable,
} from "@/db/schema";
import { getHealthyProviders, resolveAIModel } from "@/lib/ai/provider";
import { globalProviderHealth } from "@/lib/ai/provider-health";
import {
  checkDailyTokenBudget,
  finalizeTokenReservation,
  releaseTokenReservation,
  reserveDailyTokenBudget,
} from "@/lib/ai/circuit-breaker";
import { buildSamiraSystemPrompt } from "@/lib/ai/prompts";
import { generateConversationTitle } from "@/lib/ai/title";
import { extractAndSaveImportantMemory } from "@/lib/memory/engine";
import {
  buildWorkspaceContext,
  formatContextSections,
} from "@/lib/brain/context";
import { recordAgentExecution } from "@/lib/agents/orchestrator";
import { createSamiraAgentTools } from "@/lib/agents/tools";
import { planBrainExecution } from "@/lib/brain/router";
import { buildResearchBrief } from "@/lib/research/engine";
import { extractUrlFromPrompt, formatWebsiteScanForPrompt, scanPublicWebsite } from "@/lib/research/website-scan";
import { fetchPageSpeedInsights, formatPageSpeedForPrompt } from "@/lib/research/pagespeed";
import { formatWebSearchForPrompt, runLiveWebSearch, shouldRunWebSearch } from "@/lib/research/web-search";
import { crawlSitePages, formatSiteCrawlForPrompt, shouldRunSiteCrawl } from "@/lib/research/site-crawl";
import type { AgentId } from "@/lib/agents/registry";
import { recordAuditLog } from "@/lib/audit";
import { checkAtomicRateLimit, parseJsonBody } from "@/lib/validation";

export const maxDuration = 60;

const chatRequestSchema = z.object({
  conversationId: z.string().uuid().optional(),
  workspace: z.enum(["personal", "business"]).default("personal"),
  language: z.enum(["gu", "hi", "en"]).default("gu"),
  provider: z.enum(["cloudflare", "google", "groq", "openai"]).optional(),
  tier: z.enum(["auto", "fast", "reasoning"]).optional(),
  attachment: z
    .object({
      name: z.string().min(1).max(160),
      mediaType: z.string().min(3).max(80),
      dataBase64: z.string().max(4_500_000).optional(),
      textContent: z.string().max(24_000).optional(),
    })
    .optional(),
  agentId: z.string().optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(16000),
      })
    )
    .min(1)
    .max(40),
});

export async function POST(request: Request) {
  const startedAt = Date.now();
  let activeReservationId: string | null = null;
  let reservationSettled = false;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const contentLen = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLen) && contentLen > 4_800_000) {
    return NextResponse.json(
      { error: "Payload Too Large. Keep binary attachments under 3 MB." },
      { status: 413 }
    );
  }
  const parsed = await parseJsonBody(request, chatRequestSchema);
    if ("errorResponse" in parsed) {
      return parsed.errorResponse;
    }

    const { workspace, language, provider, tier, agentId, messages, attachment } = parsed.data;
    const validMessages = messages.filter((m) => m.content.trim().length > 0);
    const latestUserMessage = validMessages[validMessages.length - 1];
    if (!latestUserMessage || latestUserMessage.role !== "user") {
      return NextResponse.json(
        { error: "Please enter a valid message." },
        { status: 400 }
      );
    }

    const healthyProviders = getHealthyProviders();
    const brainPlan = planBrainExecution({
      prompt: latestUserMessage.content,
      workspaceType: workspace,
      language,
      requestedProvider: provider,
      availableProviders: healthyProviders,
      requestedAgentId: agentId as AgentId | undefined,
    });
    const plan = brainPlan.orchestration;
    const hasWebsiteScan = Boolean(extractUrlFromPrompt(latestUserMessage.content));
    const effectiveTier =
      tier === "fast" || tier === "reasoning"
        ? tier
        : hasWebsiteScan
        ? "reasoning"
        : brainPlan.tier;

    if (plan.status === "blocked") {
      await recordAgentExecution({
        userId,
        workspaceType: workspace,
        agent: plan.agent,
        intent: plan.intent,
        status: "blocked",
        durationMs: Date.now() - startedAt,
      });
      await recordAuditLog({
        userId,
        workspaceType: workspace,
        action: "AGENT_ACCESS_DENIED",
        resource: `agent:${plan.agent.id}`,
        status: "denied",
      });
      return NextResponse.json(
        {
          error: `${plan.agent.name} is not permitted in ${workspace} workspace.`,
        },
        { status: 403 }
      );
    }

    const rateOk = await checkAtomicRateLimit({
      key: `chat:${userId}`,
      maxAttempts: 30,
      windowSeconds: 60,
    });
    if (!rateOk) {
      return NextResponse.json(
        { error: "Chat rate limit reached. Please wait a moment." },
        { status: 429 }
      );
    }
    const resolved = resolveAIModel(
      provider ?? brainPlan.recommendedProvider,
      effectiveTier
    );

    let conversationId = parsed.data.conversationId;
    const isNewConversation = !conversationId;

    if (!conversationId) {
      const titlePreview = latestUserMessage.content.slice(0, 60);
      const [created] = await db
        .insert(conversations)
        .values({
          userId,
          workspaceType: workspace,
          language,
          title: titlePreview,
        })
        .returning({ id: conversations.id });
      conversationId = created.id;
    } else {
      const [owned] = await db
        .select({
          id: conversations.id,
          workspaceType: conversations.workspaceType,
        })
        .from(conversations)
        .where(
          and(
            eq(conversations.id, conversationId),
            eq(conversations.userId, userId)
          )
        )
        .limit(1);

      if (!owned) {
        return NextResponse.json(
          { error: "Conversation not found." },
          { status: 404 }
        );
      }

      if (owned.workspaceType !== workspace) {
        await recordAuditLog({
          userId,
          workspaceType: workspace,
          action: "WORKSPACE_BOUNDARY_DENIED",
          resource: `conversation:${conversationId}`,
          status: "denied",
        });
        return NextResponse.json(
          { error: "Conversation belongs to a different workspace." },
          { status: 403 }
        );
      }

      await db
        .update(conversations)
        .set({ updatedAt: new Date() })
        .where(eq(conversations.id, conversationId));
    }

    const totalInputChars = messages.slice(-8).reduce((sum, m) => sum + m.content.length, 0);
    const maxReservedOut = effectiveTier === "fast" ? 1536 : 4096;
    const estimatedTokens = Math.min(25_000, Math.ceil(totalInputChars / 3) + 600 + maxReservedOut);
    const reservation = await reserveDailyTokenBudget({
      userId,
      provider: resolved.provider,
      model: resolved.modelId,
      estimatedTokens,
    });

    if (!reservation.allowed || !reservation.reservationId) {
      const budget = await checkDailyTokenBudget(userId);
      return NextResponse.json(
        {
          error: `Daily token limit reached (${budget.usedToday}/${budget.limit}).`,
        },
        { status: 429 }
      );
    }
    const reservationId = reservation.reservationId;
    activeReservationId = reservationId;

    await db.insert(messagesTable).values({
      conversationId,
      userId,
      role: "user",
      content: latestUserMessage.content,
    });

    const workspaceContext = await buildWorkspaceContext({
      userId,
      workspaceType: workspace,
      query: latestUserMessage.content,
      contextNeeds: brainPlan.contextNeeds,
    });

    const intentGuidance =
      brainPlan.intentType === "action"
        ? "\n\nIntent Mode: ACTION. Do not claim any external action, email, GitHub issue, or workflow has been executed unless a verified tool or Action Guardian approval explicitly confirms completion."
        : brainPlan.intentType === "research"
        ? "\n\nIntent Mode: RESEARCH. Clearly distinguish verified facts from assumptions or uncertain information, and never fabricate sources, metrics, or document contents."
        : "";

    const targetUrl = extractUrlFromPrompt(latestUserMessage.content);
    let websiteScanPrompt = "";
    if (targetUrl) {
      const [htmlResult, psiResult] = await Promise.allSettled([
        scanPublicWebsite(targetUrl),
        fetchPageSpeedInsights(targetUrl),
      ]);

      if (htmlResult.status === "fulfilled") {
        websiteScanPrompt += formatWebsiteScanForPrompt(htmlResult.value);
      } else {
        const msg = htmlResult.reason instanceof Error ? htmlResult.reason.message : "Scan failed.";
        websiteScanPrompt += `\n\n## Live Website Scan Attempt\nTarget URL: ${targetUrl}\nStatus: Failed (${msg}). Tell the user honestly why the scan could not complete and do not fabricate metrics.`;
      }

      if (psiResult.status === "fulfilled") {
        websiteScanPrompt += formatPageSpeedForPrompt(psiResult.value);
      } else {
        const pmsg = psiResult.reason instanceof Error ? psiResult.reason.message : "Unavailable.";
        websiteScanPrompt += `\n\n## Google PageSpeed Insights\nStatus: Unavailable (${pmsg}). Do not invent Lighthouse scores or Core Web Vitals.`;
      }
    }

    let siteCrawlPrompt = "";
    if (targetUrl && shouldRunSiteCrawl(latestUserMessage.content)) {
      try {
        const crawl = await crawlSitePages(targetUrl, 8);
        siteCrawlPrompt = formatSiteCrawlForPrompt(crawl);
      } catch (cErr) {
        const cmsg = cErr instanceof Error ? cErr.message : "Crawl failed.";
        siteCrawlPrompt = `\n\n## Multi-Page Site Crawl\nStatus: Failed (${cmsg}).`;
      }
    }

    let webSearchPrompt = "";
    if (!targetUrl && (brainPlan.intentType === "research" || shouldRunWebSearch(latestUserMessage.content))) {
      try {
        const ws = await runLiveWebSearch(latestUserMessage.content);
        webSearchPrompt = formatWebSearchForPrompt(ws);
      } catch (wsErr) {
        const wmsg = wsErr instanceof Error ? wsErr.message : "Search unavailable.";
        webSearchPrompt = `\n\n## Live Web Search\nStatus: Failed (${wmsg}). Do not invent live web results.`;
      }
    }

    const researchBrief =
      brainPlan.intentType === "research"
        ? buildResearchBrief({
            query: latestUserMessage.content,
            docs: workspaceContext.workspaceDocs,
          })
        : null;

    const system =
      buildSamiraSystemPrompt({
        userName: session.user.name ?? "Shivam Patel",
        language,
        workspace,
      }) +
      intentGuidance +
      (researchBrief ? researchBrief.verifiedFactsPrompt : "") +
      websiteScanPrompt +
      webSearchPrompt +
      siteCrawlPrompt +
      formatContextSections({
        agent: plan.agent,
        context: workspaceContext,
      });

    let activeResolved = resolved;
    let result;
    const candidateProviders = [
      resolved.provider,
      ...getHealthyProviders().filter((p) => p !== resolved.provider),
    ];
    let lastStreamError: unknown = null;
    let activeFirstChunk: string | null = null;
    let activeIterator: AsyncIterator<string> | null = null;

    const agentTools = {
      ...createSamiraAgentTools({ userId, workspaceType: workspace }),
      ...(isOwnerSession(session) ? buildOwnerGithubTools(userId) : {}),
    };

    for (const candidate of candidateProviders) {
      try {
        activeResolved =
          candidate === resolved.provider
            ? resolved
            : resolveAIModel(candidate, effectiveTier);
        const enableTools =
          activeResolved.provider === "google" ||
          activeResolved.provider === "groq" ||
          activeResolved.provider === "openai";
        result = streamText({
      model: activeResolved.model,
      system: system + (enableTools ? "\n\nYou have live workspace tools (create_task, list_tasks, search_memories, web_search, scan_website). Call them whenever needed to fulfill the user's request with verified data. Only claim a task was created after create_task returns ok: true." : ""),
      ...(enableTools ? { tools: agentTools, stopWhen: stepCountIs(5) } : {}),
      maxOutputTokens: effectiveTier === "fast" ? 1536 : 4096,
      messages: messages.slice(-8).map((m, idx, arr) => {
        const isLastUser = idx === arr.length - 1 && m.role === "user";
        if (isLastUser && attachment?.dataBase64) {
          return {
            role: "user" as const,
            content: [
              { type: "text" as const, text: `${m.content}

[Attached File: ${attachment.name}]` },
              {
                type: "file" as const,
                data: attachment.dataBase64,
                mediaType: attachment.mediaType,
              },
            ],
          };
        }
        if (isLastUser && attachment?.textContent) {
          return {
            role: "user" as const,
            content: `${m.content}

[Attached Document: ${attachment.name}]
${attachment.textContent}`,
          };
        }
        return {
          role: m.role,
          content:
            m.role === "assistant" && idx < arr.length - 2 && m.content.length > 450
              ? m.content.slice(0, 450) + "..."
              : m.content,
        };
      }),
      onError: ({ error }) => {
        globalProviderHealth.recordFailure(activeResolved.provider);
        console.warn(
          `[ChatAPI] Stream error on provider ${activeResolved.provider}:`,
          error
        );
        console.warn(`[ChatAPI] Candidate ${candidate} stream failed:`, error);
      },
      onFinish: ({ text, usage }) => {
        globalProviderHealth.recordSuccess(activeResolved.provider);
        reservationSettled = true;
        after(async () => {
          if (text.trim()) {
            await db.insert(messagesTable).values({
              conversationId,
              userId,
              role: "assistant",
              content: text,
              provider: activeResolved.provider,
              model: activeResolved.modelId,
            });
            await db
              .update(conversations)
              .set({ updatedAt: new Date() })
              .where(eq(conversations.id, conversationId));
            if (isNewConversation) {
              const autoTitle = await generateConversationTitle({
                userMessage: latestUserMessage.content,
                assistantPreview: text,
              });
              await db
                .update(conversations)
                .set({ title: autoTitle, updatedAt: new Date() })
                .where(eq(conversations.id, conversationId));
            }
          }

          const promptTokens = usage?.inputTokens ?? 0;
          const completionTokens = usage?.outputTokens ?? 0;
          const totalTokens =
            usage?.totalTokens ?? promptTokens + completionTokens;

          await finalizeTokenReservation({
            reservationId,
            promptTokens,
            completionTokens,
            totalTokens,
          });

          await recordAgentExecution({
            userId,
            conversationId,
            workspaceType: workspace,
            agent: plan.agent,
            intent: plan.intent,
            status: "completed",
            durationMs: Date.now() - startedAt,
          });

          await extractAndSaveImportantMemory({
            userId,
            workspaceType: workspace,
            userMessage: latestUserMessage.content,
            conversationId,
            provider: activeResolved.provider,
          });
        });
      },
    });

        lastStreamError = null;
        const iter = result.textStream[Symbol.asyncIterator]();
        const first = await iter.next();
        if (first.done || !first.value) {
          throw new Error(`Empty response stream from ${candidate}`);
        }
        activeFirstChunk = first.value;
        activeIterator = iter;
        break;
      } catch (streamErr) {
        lastStreamError = streamErr;
        globalProviderHealth.recordFailure(candidate);
        console.warn(`[ChatAPI] Provider ${candidate} failed, trying fallback:`, streamErr);
      }
    }

    if (!result || !activeFirstChunk || !activeIterator) {
      reservationSettled = true;
      await releaseTokenReservation(reservationId);
      throw lastStreamError ?? new Error("All configured AI providers failed.");
    }

    const encoder = new TextEncoder();
    const firstChunkText = activeFirstChunk;
    const streamIter = activeIterator;
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          controller.enqueue(encoder.encode(firstChunkText));
          while (true) {
            const next = await streamIter.next();
            if (next.done) break;
            if (next.value) {
              controller.enqueue(encoder.encode(next.value));
            }
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Samira-Conversation-Id": conversationId,
        "X-Samira-Provider": activeResolved.provider,
        "X-Samira-Model": activeResolved.modelId,
        "X-Samira-Brain-Tier": effectiveTier,
        "X-Samira-Agent-Id": plan.agent.id,
        "X-Samira-Agent-Name": plan.agent.name,
        "X-Samira-Fallback": String(activeResolved.fallbackUsed || activeResolved.provider !== resolved.provider),
        "X-Samira-Tools-Enabled": String(activeResolved.provider !== "cloudflare"),
        "X-Samira-Knowledge-Mode": workspaceContext.knowledgeMode,
        "X-Samira-Intent": brainPlan.intentType,
        "X-Samira-Verification-Required": String(brainPlan.requiresVerification),
        ...(researchBrief ? { "X-Samira-Research-Confidence": researchBrief.confidence } : {}),
      },
    });
  } catch (error) {
    if (activeReservationId && !reservationSettled) {
      reservationSettled = true;
      await releaseTokenReservation(activeReservationId);
    }
    console.error("[ChatAPI] Error:", error);
    return NextResponse.json(
      { error: "Unable to process chat request right now." },
      { status: 500 }
    );
  }
}
