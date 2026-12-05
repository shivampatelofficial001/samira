import { generateText } from "ai";
import { and, cosineDistance, desc, eq, gte, ilike, isNotNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { memories } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { resolveAIModel, type AIProviderName } from "@/lib/ai/provider";
import { recordAIUsage } from "@/lib/ai/circuit-breaker";
import { generateEmbedding } from "./embeddings";

export type MemoryCategory =
  | "preference"
  | "decision"
  | "project"
  | "business"
  | "relationship"
  | "fact";

export interface SaveMemoryInput {
  userId: string;
  workspaceType: "personal" | "business";
  category: MemoryCategory;
  title: string;
  content: string;
  importance?: number;
  sourceConversationId?: string;
}

export async function saveMemory(input: SaveMemoryInput) {
  const textForVector = `${input.title}\n${input.content}`;
  const embedding = await generateEmbedding(textForVector);

  const [created] = await db
    .insert(memories)
    .values({
      userId: input.userId,
      workspaceType: input.workspaceType,
      category: input.category,
      title: input.title.trim(),
      content: input.content.trim(),
      importance: Math.min(5, Math.max(1, input.importance ?? 3)),
      sourceConversationId: input.sourceConversationId ?? null,
      embedding,
    })
    .returning({
      id: memories.id,
      workspaceType: memories.workspaceType,
      category: memories.category,
      title: memories.title,
      content: memories.content,
      importance: memories.importance,
      createdAt: memories.createdAt,
    });

  await recordAuditLog({
    userId: input.userId,
    workspaceType: input.workspaceType,
    action: "MEMORY_CREATE",
    resource: `memory:${created.id}`,
    status: "success",
    metadata: { category: created.category, title: created.title },
  });

  return created;
}

export async function searchRelevantMemories(params: {
  userId: string;
  workspaceType: "personal" | "business";
  query: string;
  limit?: number;
}) {
  const maxItems = params.limit ?? 5;
  const queryEmbedding = await generateEmbedding(params.query);

  if (queryEmbedding) {
    const similarity = sql<number>`1 - (${cosineDistance(
      memories.embedding,
      queryEmbedding
    )})`;

    const vectorRows = await db
      .select({
        id: memories.id,
        category: memories.category,
        title: memories.title,
        content: memories.content,
        importance: memories.importance,
        similarity,
      })
      .from(memories)
      .where(
        and(
          eq(memories.userId, params.userId),
          eq(memories.workspaceType, params.workspaceType),
          isNotNull(memories.embedding),
          gte(memories.importance, 3)
        )
      )
      .orderBy(desc(similarity), desc(memories.importance))
      .limit(maxItems);

    if (vectorRows.length > 0) {
      return vectorRows;
    }
  }

  const pattern = `%${params.query.trim().slice(0, 60)}%`;
  return db
    .select({
      id: memories.id,
      category: memories.category,
      title: memories.title,
      content: memories.content,
      importance: memories.importance,
    })
    .from(memories)
    .where(
      and(
        eq(memories.userId, params.userId),
        eq(memories.workspaceType, params.workspaceType),
        gte(memories.importance, 3),
        or(ilike(memories.title, pattern), ilike(memories.content, pattern))
      )
    )
    .orderBy(desc(memories.importance), desc(memories.updatedAt))
    .limit(maxItems);
}

export async function extractAndSaveImportantMemory(params: {
  userId: string;
  workspaceType: "personal" | "business";
  userMessage: string;
  conversationId: string;
  provider?: AIProviderName;
}) {
  if (params.userMessage.trim().length < 25) {
    return;
  }

  try {
    const resolved = resolveAIModel(params.provider);
    const { text, usage } = await generateText({
      model: resolved.model,
      system:
        'You are a strict memory filter. Decide if the user message states an enduring personal preference, important decision, project detail, Alphabet Infosystems business fact, or deadline worth saving long-term. Ignore casual greetings or one-off questions. Reply ONLY with valid JSON: {"save": false} OR {"save": true, "category": "preference|decision|project|business|relationship|fact", "title": "short 3-6 word title", "content": "concise factual summary", "importance": 3}.',
      prompt: params.userMessage,
    });

    const pTok = usage?.inputTokens ?? 0;
    const cTok = usage?.outputTokens ?? 0;
    await recordAIUsage({
      userId: params.userId,
      provider: resolved.provider,
      model: resolved.modelId,
      promptTokens: pTok,
      completionTokens: cTok,
      totalTokens: usage?.totalTokens ?? pTok + cTok,
    });

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return;
    const parsed = JSON.parse(jsonMatch[0]);

    if (
      parsed?.save === true &&
      typeof parsed.title === "string" &&
      typeof parsed.content === "string" &&
      Number(parsed.importance ?? 0) >= 3
    ) {
      const validCategories: MemoryCategory[] = [
        "preference",
        "decision",
        "project",
        "business",
        "relationship",
        "fact",
      ];
      const category: MemoryCategory = validCategories.includes(parsed.category)
        ? parsed.category
        : "fact";

      await saveMemory({
        userId: params.userId,
        workspaceType: params.workspaceType,
        category,
        title: parsed.title,
        content: parsed.content,
        importance: Number(parsed.importance),
        sourceConversationId: params.conversationId,
      });
    }
  } catch (error) {
    console.error("[MemoryExtract] Skipped extraction:", error);
  }
}
