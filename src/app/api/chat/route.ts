import { after, NextResponse } from "next/server";
import { streamText } from "ai";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import {
  conversations,
  knowledgeDocs,
  messages as messagesTable,
} from "@/db/schema";
import { resolveAIModel } from "@/lib/ai/provider";
import {
  checkDailyTokenBudget,
  recordAIUsage,
} from "@/lib/ai/circuit-breaker";
import { buildSamiraSystemPrompt } from "@/lib/ai/prompts";
import {
  extractAndSaveImportantMemory,
  searchRelevantMemories,
} from "@/lib/memory/engine";
import {
  recordAgentExecution,
  selectAgentForRequest,
} from "@/lib/agents/orchestrator";
import type { AgentId } from "@/lib/agents/registry";
import { recordAuditLog } from "@/lib/audit";
import { parseJsonBody } from "@/lib/validation";

const chatRequestSchema = z.object({
  conversationId: z.string().uuid().optional(),
  workspace: z.enum(["personal", "business"]).default("personal"),
  language: z.enum(["gu", "hi", "en"]).default("gu"),
  provider: z.enum(["cloudflare", "google", "groq", "openai"]).optional(),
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
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const parsed = await parseJsonBody(request, chatRequestSchema);
    if ("errorResponse" in parsed) {
      return parsed.errorResponse;
    }

    const { workspace, language, provider, agentId, messages } = parsed.data;
    const latestUserMessage = messages[messages.length - 1];

    const plan = selectAgentForRequest({
      prompt: latestUserMessage.content,
      workspaceType: workspace,
      requestedAgentId: agentId as AgentId | undefined,
    });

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

    const budget = await checkDailyTokenBudget(userId);
    if (!budget.allowed) {
      return NextResponse.json(
        {
          error: `Daily token limit reached (${budget.usedToday}/${budget.limit}).`,
        },
        { status: 429 }
      );
    }

    const resolved = resolveAIModel(provider);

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
    }

    await db.insert(messagesTable).values({
      conversationId,
      userId,
      role: "user",
      content: latestUserMessage.content,
    });

    const [relevantMemories, workspaceDocs] = await Promise.all([
      searchRelevantMemories({
        userId,
        workspaceType: workspace,
        query: latestUserMessage.content,
        limit: 5,
      }),
      db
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
        .limit(3),
    ]);

    const memoryContext =
      relevantMemories.length > 0
        ? "\n\nRelevant Long-Term Memories:\n" +
          relevantMemories
            .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
            .join("\n")
        : "";

    const knowledgeContext =
      workspaceDocs.length > 0
        ? "\n\nRelevant Knowledge Center Notes:\n" +
          workspaceDocs
            .map((d) => `- [${d.category}] ${d.title}: ${d.content.slice(0, 300)}`)
            .join("\n")
        : "";

    const agentContext = `\n\nActive Agent: ${plan.agent.name}\nRole Guidance: ${plan.agent.systemGuidance}`;

    const system =
      buildSamiraSystemPrompt({
        userName: session.user.name ?? "Shivam Patel",
        language,
        workspace,
      }) +
      agentContext +
      memoryContext +
      knowledgeContext;

    const result = streamText({
      model: resolved.model,
      system,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      onFinish: ({ text, usage }) => {
        after(async () => {
          if (text.trim()) {
            await db.insert(messagesTable).values({
              conversationId,
              userId,
              role: "assistant",
              content: text,
              provider: resolved.provider,
              model: resolved.modelId,
            });
          }

          const promptTokens = usage?.inputTokens ?? 0;
          const completionTokens = usage?.outputTokens ?? 0;
          const totalTokens =
            usage?.totalTokens ?? promptTokens + completionTokens;

          await recordAIUsage({
            userId,
            provider: resolved.provider,
            model: resolved.modelId,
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
            provider: resolved.provider,
          });
        });
      },
    });

    return result.toTextStreamResponse({
      headers: {
        "X-Samira-Conversation-Id": conversationId,
        "X-Samira-Provider": resolved.provider,
        "X-Samira-Model": resolved.modelId,
        "X-Samira-Agent-Id": plan.agent.id,
        "X-Samira-Agent-Name": plan.agent.name,
        "X-Samira-Fallback": String(resolved.fallbackUsed),
      },
    });
  } catch (error) {
    console.error("[ChatAPI] Error:", error);
    return NextResponse.json(
      { error: "Unable to process chat request right now." },
      { status: 500 }
    );
  }
}
