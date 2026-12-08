import { generateText } from "ai";
import { and, cosineDistance, desc, eq, gte, ilike, isNotNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { memories } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { resolveAIModel, type AIProviderName } from "@/lib/ai/provider";
import { finalizeTokenReservation, reserveDailyTokenBudget } from "@/lib/ai/circuit-breaker";
import { escapeIlikePattern } from "@/lib/validation";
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
  isPinned?: boolean;
  reviewStatus?: "approved" | "pending_review" | "rejected";
  sourceConversationId?: string;
}

const MEMORY_SIGNAL_REGEX =
  /(remember|prefer|always|never|my name|i am|we use|our project|deadline|client|alphabet|budget|goal|decision|યાદ|પસંદ|હંમેશા|મારું|અમારો|પ્રોજેક્ટ|ક્લાયન્ટ|निर्णय|याद|पसंद|प्रोजेक्ट|मेरा)/i;

export function shouldAttemptMemoryExtraction(message: string): boolean {
  const clean = message.trim();
  if (clean.length < 30) return false;
  if (clean.endsWith("?") && !MEMORY_SIGNAL_REGEX.test(clean)) {
    return false;
  }
  return MEMORY_SIGNAL_REGEX.test(clean);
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
      isPinned: Boolean(input.isPinned),
      reviewStatus: input.reviewStatus ?? "approved",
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
      isPinned: memories.isPinned,
      reviewStatus: memories.reviewStatus,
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
  const cleanQuery = params.query.trim();
  const keywords = cleanQuery
    .split(/\s+/)
    .filter((w) => w.length >= 3)
    .slice(0, 3);

  const keywordMatches =
    keywords.length > 0
      ? await db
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
              eq(memories.reviewStatus, "approved"),
              gte(memories.importance, 3),
              or(
                ...keywords.flatMap((kw) => {
                  const safeKw = escapeIlikePattern(kw);
                  return [
                    ilike(memories.title, `%${safeKw}%`),
                    ilike(memories.content, `%${safeKw}%`),
                  ];
                })
              )
            )
          )
          .orderBy(desc(memories.isPinned), desc(memories.importance), desc(memories.updatedAt))
          .limit(maxItems)
      : [];

  const queryEmbedding = await generateEmbedding(cleanQuery);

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
          eq(memories.reviewStatus, "approved"),
          isNotNull(memories.embedding),
          gte(memories.importance, 3)
        )
      )
      .orderBy(desc(memories.isPinned), desc(similarity), desc(memories.importance))
      .limit(maxItems);

    const filteredVectorRows = vectorRows.filter(
      (row) => Number(row.similarity ?? 0) >= 0.52
    );

    if (filteredVectorRows.length > 0 || keywordMatches.length > 0) {
      const seen = new Set<string>();
      const merged = [];
      for (const row of [...keywordMatches, ...filteredVectorRows]) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          merged.push(row);
        }
        if (merged.length >= maxItems) break;
      }
      return merged;
    }
  }

  return keywordMatches;
}

export async function extractAndSaveImportantMemory(params: {
  userId: string;
  workspaceType: "personal" | "business";
  userMessage: string;
  conversationId: string;
  provider?: AIProviderName;
}) {
  if (!shouldAttemptMemoryExtraction(params.userMessage)) {
    return;
  }

  let reservationId: string | undefined;
  let finalized = false;

  try {
    const resolved = resolveAIModel(params.provider, "fast");
    const reservation = await reserveDailyTokenBudget({
      userId: params.userId,
      provider: resolved.provider,
      model: resolved.modelId,
      estimatedTokens: 320,
    });
    if (!reservation.allowed || !reservation.reservationId) {
      return;
    }
    reservationId = reservation.reservationId;

    const { text, usage } = await generateText({
      model: resolved.model,
      maxOutputTokens: 120,
      system:
        'You are a strict memory filter. Decide if the user message states an enduring personal preference, important decision, project detail, Alphabet Infosystems business fact, or deadline worth saving long-term. Ignore casual greetings or one-off questions. Reply ONLY with valid JSON: {"save": false} OR {"save": true, "category": "preference|decision|project|business|relationship|fact", "title": "short 3-6 word title", "content": "concise factual summary", "importance": 3}.',
      prompt: params.userMessage,
    });

    const pTok = usage?.inputTokens ?? 0;
    const cTok = usage?.outputTokens ?? 0;
    await finalizeTokenReservation({
      reservationId,
      promptTokens: pTok,
      completionTokens: cTok,
      totalTokens: usage?.totalTokens ?? pTok + cTok,
    });
    finalized = true;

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
        isPinned: false,
        reviewStatus: "pending_review",
        sourceConversationId: params.conversationId,
      });
    }
  } catch (error) {
    if (reservationId && !finalized) {
      await finalizeTokenReservation({
        reservationId,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
      }).catch(() => {});
    }
    console.error("[MemoryExtract] Skipped extraction:", error);
  }
}
