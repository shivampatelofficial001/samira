import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { aiUsageLogs, users } from "@/db/schema";

export function getStartOfIstDayUtc(): Date {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const nowIst = new Date(Date.now() + IST_OFFSET_MS);
  const utcMidnightIst = Date.UTC(
    nowIst.getUTCFullYear(),
    nowIst.getUTCMonth(),
    nowIst.getUTCDate(),
    0,
    0,
    0,
    0
  );
  return new Date(utcMidnightIst - IST_OFFSET_MS);
}

export function getDailyTokenLimit(): number {
  const parsed = Number(process.env.SAMIRA_DAILY_TOKEN_LIMIT ?? "100000");
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 100000;
}

export function getUserDailyTokenLimit(): number {
  const parsed = Number(process.env.USER_DAILY_TOKEN_LIMIT ?? "7000");
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 7000;
}

export async function getDailyTokenLimitForUser(userId: string): Promise<number> {
  const [userRow] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return userRow?.role === "owner" ? getDailyTokenLimit() : getUserDailyTokenLimit();
}

export async function checkDailyTokenBudget(userId: string): Promise<{
  allowed: boolean;
  usedToday: number;
  limit: number;
  remaining: number;
  warning80: boolean;
}> {
  const limit = await getDailyTokenLimitForUser(userId);
  const startOfDay = getStartOfIstDayUtc();

  const [row] = await db
    .select({
      total: sql<number>`coalesce(sum(${aiUsageLogs.totalTokens}), 0)::int`,
    })
    .from(aiUsageLogs)
    .where(
      and(
        eq(aiUsageLogs.userId, userId),
        gte(aiUsageLogs.createdAt, startOfDay),
        sql`(${aiUsageLogs.status} = 'completed' OR (${aiUsageLogs.status} = 'reserved' AND ${aiUsageLogs.createdAt} >= now() - interval '5 minutes'))`
      )
    );

  const usedToday = Number(row?.total ?? 0);
  const remaining = Math.max(0, limit - usedToday);
  return {
    allowed: usedToday < limit,
    usedToday,
    limit,
    remaining,
    warning80: usedToday >= Math.floor(limit * 0.8),
  };
}

/**
 * Concurrency-safe atomic token reservation.
 * Uses a single INSERT ... SELECT ... WHERE statement so concurrent requests
 * cannot race past the daily hard quota.
 */
export async function reserveDailyTokenBudget(input: {
  userId: string;
  provider: string;
  model: string;
  estimatedTokens: number;
}): Promise<{
  allowed: boolean;
  reservationId: string | null;
  limit: number;
}> {
  const limit = await getDailyTokenLimitForUser(input.userId);
  const startOfDay = getStartOfIstDayUtc();
  const estimated = Math.max(1, Math.min(limit, Math.floor(input.estimatedTokens)));

  const result = await db.execute(sql`
    WITH lock AS (
      SELECT pg_advisory_xact_lock(hashtext(${input.userId}))
    )
    INSERT INTO ai_usage_logs (
      user_id,
      provider,
      model,
      prompt_tokens,
      completion_tokens,
      total_tokens,
      status
    )
    SELECT
      ${input.userId},
      ${input.provider},
      ${input.model},
      0,
      0,
      ${estimated},
      'reserved'
    FROM lock
    WHERE (
      SELECT coalesce(sum(total_tokens), 0)::int
      FROM ai_usage_logs
      WHERE user_id = ${input.userId}
        AND created_at >= ${startOfDay}
        AND (
          status = 'completed'
          OR (status = 'reserved' AND created_at >= now() - interval '5 minutes')
        )
    ) + ${estimated} <= ${limit}
    RETURNING id
  `);

  const rows = (result as { rows?: Array<{ id?: string }> }).rows ?? [];
  const reservationId = rows[0]?.id ?? null;

  return {
    allowed: Boolean(reservationId),
    reservationId,
    limit,
  };
}

export async function finalizeTokenReservation(input: {
  reservationId: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}): Promise<void> {
  try {
    await db
      .update(aiUsageLogs)
      .set({
        promptTokens: Math.max(0, input.promptTokens),
        completionTokens: Math.max(0, input.completionTokens),
        totalTokens: Math.max(0, input.totalTokens),
        status: "completed",
      })
      .where(eq(aiUsageLogs.id, input.reservationId));
  } catch (error) {
    console.error("[AIUsage] Failed to finalize reservation:", error);
  }
}

export async function releaseTokenReservation(
  reservationId: string
): Promise<void> {
  try {
    await db
      .update(aiUsageLogs)
      .set({
        totalTokens: 0,
        status: "released",
      })
      .where(
        and(
          eq(aiUsageLogs.id, reservationId),
          eq(aiUsageLogs.status, "reserved")
        )
      );
  } catch (error) {
    console.error("[AIUsage] Failed to release reservation:", error);
  }
}

export async function recordAIUsage(input: {
  userId: string;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}): Promise<void> {
  try {
    await db.insert(aiUsageLogs).values({
      userId: input.userId,
      provider: input.provider,
      model: input.model,
      promptTokens: Math.max(0, input.promptTokens),
      completionTokens: Math.max(0, input.completionTokens),
      totalTokens: Math.max(0, input.totalTokens),
      status: "completed",
    });
  } catch (error) {
    console.error("[AIUsage] Failed to record usage:", error);
  }
}

export async function getProviderUsageBreakdown(userId: string) {
  const startOfDay = getStartOfIstDayUtc();
  return db
    .select({
      provider: aiUsageLogs.provider,
      model: aiUsageLogs.model,
      totalTokens: sql<number>`coalesce(sum(${aiUsageLogs.totalTokens}), 0)::int`,
      requests: sql<number>`count(*)::int`,
    })
    .from(aiUsageLogs)
    .where(
      and(
        eq(aiUsageLogs.userId, userId),
        gte(aiUsageLogs.createdAt, startOfDay),
        eq(aiUsageLogs.status, "completed")
      )
    )
    .groupBy(aiUsageLogs.provider, aiUsageLogs.model)
    .orderBy(desc(sql`coalesce(sum(${aiUsageLogs.totalTokens}), 0)`));
}
