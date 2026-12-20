import { generateText } from "ai";
import { and, cosineDistance, desc, eq, gte, ilike, isNotNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { memories } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { resolveAIModel, type AIProviderName } from "@/lib/ai/provider";
import { finalizeTokenReservation, reserveDailyTokenBudget } from "@/lib/ai/circuit-breaker";
import { escapeIlikePattern } from "@/lib/validation";
import { generateEmbedding, generateEmbeddingWithMeta } from "./embeddings";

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

export function normalizeMemoryText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isDuplicateMemoryContent(
  existing: { title: string; content: string },
  incoming: { title: string; content: string }
): boolean {
  const existingTitle = normalizeMemoryText(existing.title);
  const incomingTitle = normalizeMemoryText(incoming.title);
  if (existingTitle && incomingTitle && existingTitle === incomingTitle) {
    return true;
  }

  const existingContent = normalizeMemoryText(existing.content);
  const incomingContent = normalizeMemoryText(incoming.content);
  if (
    existingContent.length >= 12 &&
    incomingContent.length >= 12 &&
    existingContent === incomingContent
  ) {
    return true;
  }

  return false;
}

export async function saveMemory(input: SaveMemoryInput) {
  const cleanTitle = input.title.trim();
  const cleanContent = input.content.trim();
  const normalizedImportance = Math.min(5, Math.max(1, input.importance ?? 3));
  const textForVector = `${cleanTitle}\n${cleanContent}`;
  const embeddingMeta = await generateEmbeddingWithMeta(textForVector);
  const embedding = embeddingMeta?.vector ?? null;

  const activeScope = and(
    eq(memories.userId, input.userId),
    eq(memories.workspaceType, input.workspaceType),
    ne(memories.reviewStatus, "rejected")
  );

  // 1. Check for duplicate title/content within the same user & workspace
  const safeTitlePattern = `%${escapeIlikePattern(cleanTitle)}%`;
  const textCandidates = await db
    .select({
      id: memories.id,
      title: memories.title,
      content: memories.content,
      importance: memories.importance,
      isPinned: memories.isPinned,
      reviewStatus: memories.reviewStatus,
    })
    .from(memories)
    .where(
      and(
        activeScope,
        or(
          ilike(memories.title, safeTitlePattern),
          ilike(memories.content, `%${escapeIlikePattern(cleanContent.slice(0, 80))}%`)
        )
      )
    )
    .orderBy(desc(memories.updatedAt))
    .limit(5);

  let duplicateMatch:
    | {
        id: string;
        title: string;
        content: string;
        importance: number;
        isPinned: boolean;
        reviewStatus: string;
        reason: "text_match" | "vector_match";
        similarity?: number;
      }
    | undefined;

  const exactMatch = textCandidates.find((row) =>
    isDuplicateMemoryContent(row, { title: cleanTitle, content: cleanContent })
  );
  if (exactMatch) {
    duplicateMatch = { ...exactMatch, reason: "text_match" };
  }

  // 2. If no text match, check high cosine similarity (>= 0.92)
  if (!duplicateMatch && embedding) {
    const similarity = sql<number>`1 - (${cosineDistance(
      memories.embedding,
      embedding
    )})`;
    const vectorCandidates = await db
      .select({
        id: memories.id,
        title: memories.title,
        content: memories.content,
        importance: memories.importance,
        isPinned: memories.isPinned,
        reviewStatus: memories.reviewStatus,
        similarity,
      })
      .from(memories)
      .where(and(activeScope, isNotNull(memories.embedding)))
      .orderBy(desc(similarity))
      .limit(1);

    const best = vectorCandidates[0];
    if (best && Number(best.similarity ?? 0) >= 0.92) {
      duplicateMatch = {
        id: best.id,
        title: best.title,
        content: best.content,
        importance: best.importance,
        isPinned: best.isPinned,
        reviewStatus: best.reviewStatus,
        reason: "vector_match",
        similarity: Number(best.similarity),
      };
    }
  }

  if (duplicateMatch) {
    const mergedContent =
      cleanContent.length >= duplicateMatch.content.length
        ? cleanContent
        : duplicateMatch.content;
    const mergedStatus =
      duplicateMatch.reviewStatus === "approved" ||
      input.reviewStatus === "approved"
        ? "approved"
        : input.reviewStatus ?? duplicateMatch.reviewStatus;

    const [updated] = await db
      .update(memories)
      .set({
        content: mergedContent,
        importance: Math.max(duplicateMatch.importance, normalizedImportance),
        isPinned: duplicateMatch.isPinned || Boolean(input.isPinned),
        reviewStatus: mergedStatus,
        ...(embedding ? { embedding } : {}),
        updatedAt: new Date(),
      })
      .where(eq(memories.id, duplicateMatch.id))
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
      action: "MEMORY_DEDUPLICATED",
      resource: `memory:${updated.id}`,
      status: "success",
      metadata: {
        category: updated.category,
        title: updated.title,
        reason: duplicateMatch.reason,
        embeddingModel: embeddingMeta?.model ?? "none",
        ...(duplicateMatch.similarity !== undefined
          ? { similarity: Number(duplicateMatch.similarity.toFixed(4)) }
          : {}),
      },
    });

    return { ...updated, deduplicated: true };
  }

  const [created] = await db
    .insert(memories)
    .values({
      userId: input.userId,
      workspaceType: input.workspaceType,
      category: input.category,
      title: cleanTitle,
      content: cleanContent,
      importance: normalizedImportance,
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
    metadata: {
      category: created.category,
      title: created.title,
      embeddingModel: embeddingMeta?.model ?? "none",
    },
  });

  return { ...created, deduplicated: false };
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
