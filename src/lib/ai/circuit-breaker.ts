import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { aiUsageLogs } from "@/db/schema";

export async function checkDailyTokenBudget(userId: string): Promise<{
  allowed: boolean;
  usedToday: number;
  limit: number;
  warning80: boolean;
}> {
  const limit = Number(process.env.SAMIRA_DAILY_TOKEN_LIMIT ?? "100000");
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [row] = await db
    .select({
      total: sql<number>`coalesce(sum(${aiUsageLogs.totalTokens}), 0)::int`,
    })
    .from(aiUsageLogs)
    .where(
      and(
        eq(aiUsageLogs.userId, userId),
        gte(aiUsageLogs.createdAt, startOfDay)
      )
    );

  const usedToday = Number(row?.total ?? 0);
  return {
    allowed: usedToday < limit,
    usedToday,
    limit,
    warning80: usedToday >= Math.floor(limit * 0.8),
  };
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
      promptTokens: input.promptTokens,
      completionTokens: input.completionTokens,
      totalTokens: input.totalTokens,
    });
  } catch (error) {
    console.error("[AIUsage] Failed to record usage:", error);
  }
}
