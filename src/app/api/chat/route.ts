import { after, NextResponse } from "next/server";
import { streamText } from "ai";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import {
  actionApprovals,
  conversations,
  knowledgeDocs,
  messages as messagesTable,
  projects,
  tasks,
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
import {
  extractAndSaveImportantMemory,
  searchRelevantMemories,
} from "@/lib/memory/engine";
import { recordAgentExecution } from "@/lib/agents/orchestrator";
import { planBrainExecution } from "@/lib/brain/router";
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
        content: z.string().min(1).max(16000),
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
    const latestUserMessage = messages[messages.length - 1];

    const brainPlan = planBrainExecution({
      prompt: latestUserMessage.content,
      workspaceType: workspace,
      language,
      requestedProvider: provider,
      requestedAgentId: agentId as AgentId | undefined,
    });
    const plan = brainPlan.orchestration;
    const effectiveTier = tier === "fast" || tier === "reasoning" ? tier : brainPlan.tier;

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
    const resolved = resolveAIModel(provider, effectiveTier);

    let conversationId = parsed.data.conversationId;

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
    const maxReservedOut = effectiveTier === "fast" ? 1024 : 1536;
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

    const [
      relevantMemories,
      workspaceDocs,
      recentTasks,
      userProjects,
      pendingApprovals,
    ] = await Promise.all([
      brainPlan.contextNeeds.memory
        ? searchRelevantMemories({
            userId,
            workspaceType: workspace,
            query: latestUserMessage.content,
            limit: 3,
          })
        : Promise.resolve([]),
      brainPlan.contextNeeds.knowledge
        ? db
            .select({
              title: knowledgeDocs.title,
              category: knowledgeDocs.category,
              content: knowledgeDocs.content,
            })
            .from(knowledgeDocs)
            .where(
              and(
                eq(knowledgeDocs.userId, userId),
                eq(knowledgeDocs.workspaceType, workspace)
              )
            )
            .orderBy(desc(knowledgeDocs.updatedAt))
            .limit(3)
        : Promise.resolve([]),
      brainPlan.contextNeeds.tasks
        ? db
            .select({
              title: tasks.title,
              status: tasks.status,
              priority: tasks.priority,
              dueAt: tasks.dueAt,
            })
            .from(tasks)
            .where(
              and(
                eq(tasks.userId, userId),
                eq(tasks.workspaceType, workspace)
              )
            )
            .orderBy(desc(tasks.updatedAt))
            .limit(12)
        : Promise.resolve([]),
      brainPlan.contextNeeds.projects
        ? db
            .select({
              name: projects.name,
              status: projects.status,
              githubRepo: projects.githubRepo,
            })
            .from(projects)
            .where(and(eq(projects.userId, userId), eq(projects.workspaceType, workspace)))
            .orderBy(desc(projects.updatedAt))
            .limit(5)
        : Promise.resolve([]),
      db
        .select({
          title: actionApprovals.title,
          actionType: actionApprovals.actionType,
          riskLevel: actionApprovals.riskLevel,
          approvalStatus: actionApprovals.approvalStatus,
        })
        .from(actionApprovals)
        .where(
          and(
            eq(actionApprovals.userId, userId),
            eq(actionApprovals.workspaceType, workspace),
            eq(actionApprovals.approvalStatus, "pending")
          )
        )
        .orderBy(desc(actionApprovals.createdAt))
        .limit(3),
    ]);

    const openTasks = recentTasks
      .filter((t) => t.status !== "completed" && t.status !== "done")
      .slice(0, 8);
    const liveTaskContext =
      openTasks.length > 0
        ? "\n\nOpen Workspace Tasks:\n" +
          openTasks
            .map(
              (t) =>
                `- [${t.priority}] ${t.title} (${t.status}${t.dueAt ? ", due " + new Date(t.dueAt).toLocaleDateString("en-IN") : ""})`
            )
            .join("\n")
        : "";
    const liveProjectContext =
      userProjects.length > 0
        ? "\n\nAlphabet Infosystems & Active Projects:\n" +
          userProjects
            .map(
              (p) =>
                `- ${p.name} [${p.status}]${p.githubRepo ? " (" + p.githubRepo + ")" : ""}`
            )
            .join("\n")
        : "";
    const liveApprovalContext =
      pendingApprovals.length > 0
        ? "\n\nPending Action Guardian Approvals:\n" +
          pendingApprovals
            .map((a) => `- [${a.riskLevel}] ${a.title} (${a.actionType})`)
            .join("\n")
        : "";
    const founderIdentityContext =
      "\n\nCore Founder & Company Context: Shivam Patel is the Founder of Alphabet Infosystems (core services: Website Development, ERP Systems, SaaS Products, AI Automation, Business Software Solutions).";

    const memoryContext =
      relevantMemories.length > 0
        ? "\n\nRelevant Long-Term Memories:\n" +
          relevantMemories
            .map((m) => `- [${m.category}] ${m.title}: ${m.content.slice(0, 150)}`)
            .join("\n")
        : "";

    const knowledgeContext =
      workspaceDocs.length > 0
        ? "\n\nRelevant Knowledge Center Notes:\n" +
          workspaceDocs
            .map((d) => `- [${d.category}] ${d.title}: ${d.content.slice(0, 180)}`)
            .join("\n")
        : "";

    const agentContext = `\n\nActive Agent: ${plan.agent.name}\nRole Guidance: ${plan.agent.systemGuidance}`;

    const system =
      buildSamiraSystemPrompt({
        userName: session.user.name ?? "Shivam Patel",
        language,
        workspace,
      }) +
      founderIdentityContext +
      agentContext +
      memoryContext +
      knowledgeContext +
      liveTaskContext +
      liveProjectContext +
      liveApprovalContext;

    let activeResolved = resolved;
    let result;
    const candidateProviders = [
      resolved.provider,
      ...getHealthyProviders().filter((p) => p !== resolved.provider),
    ];
    let lastStreamError: unknown = null;

    for (const candidate of candidateProviders) {
      try {
        activeResolved =
          candidate === resolved.provider
            ? resolved
            : resolveAIModel(candidate, effectiveTier);
        result = streamText({
      model: activeResolved.model,
      system,
      maxOutputTokens: effectiveTier === "fast" ? 512 : 1536,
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
        if (!reservationSettled) {
          reservationSettled = true;
          after(async () => {
            await releaseTokenReservation(reservationId);
            await recordAgentExecution({
              userId,
              conversationId,
              workspaceType: workspace,
              agent: plan.agent,
              intent: plan.intent,
              status: "error",
              durationMs: Date.now() - startedAt,
            });
          });
        }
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
        break;
      } catch (streamErr) {
        lastStreamError = streamErr;
        globalProviderHealth.recordFailure(candidate);
        console.warn(`[ChatAPI] Provider ${candidate} failed, trying fallback:`, streamErr);
      }
    }

    if (!result) {
      reservationSettled = true;
      await releaseTokenReservation(reservationId);
      throw lastStreamError ?? new Error("All configured AI providers failed.");
    }

    return result.toTextStreamResponse({
      headers: {
        "X-Samira-Conversation-Id": conversationId,
        "X-Samira-Provider": activeResolved.provider,
        "X-Samira-Model": activeResolved.modelId,
        "X-Samira-Brain-Tier": effectiveTier,
        "X-Samira-Agent-Id": plan.agent.id,
        "X-Samira-Agent-Name": plan.agent.name,
        "X-Samira-Fallback": String(activeResolved.fallbackUsed || activeResolved.provider !== resolved.provider),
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
