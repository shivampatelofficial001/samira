import { NextResponse } from "next/server";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { isOwnerSession } from "@/lib/validation";
import { db } from "@/db";
import { agentExecutions, auditLogs } from "@/db/schema";
import { checkDailyTokenBudget } from "@/lib/ai/circuit-breaker";
import { generateText } from "ai";
import { getAvailableProviders, resolveAIModel, type AIProviderName } from "@/lib/ai/provider";
import { globalProviderHealth } from "@/lib/ai/provider-health";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isOwnerSession(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const userId = session.user.id;
  const dbStart = Date.now();
  let dbHealthy = false;
  let dbLatencyMs = 0;

  try {
    await db.execute(sql`SELECT 1`);
    dbHealthy = true;
    dbLatencyMs = Date.now() - dbStart;
  } catch {
    dbHealthy = false;
    dbLatencyMs = Date.now() - dbStart;
  }

  const since24h = new Date(Date.now() - 24 * 60 * 60_000);

  const [budget, recentAudits, recentAgents, deniedRow, errorRow] =
    await Promise.all([
      checkDailyTokenBudget(userId),
      db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          resource: auditLogs.resource,
          status: auditLogs.status,
          workspaceType: auditLogs.workspaceType,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .where(eq(auditLogs.userId, userId))
        .orderBy(desc(auditLogs.createdAt))
        .limit(15),
      db
        .select({
          id: agentExecutions.id,
          agentName: agentExecutions.agentName,
          intent: agentExecutions.intent,
          status: agentExecutions.status,
          durationMs: agentExecutions.durationMs,
          workspaceType: agentExecutions.workspaceType,
          createdAt: agentExecutions.createdAt,
        })
        .from(agentExecutions)
        .where(eq(agentExecutions.userId, userId))
        .orderBy(desc(agentExecutions.createdAt))
        .limit(10),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.userId, userId),
            eq(auditLogs.status, "denied"),
            gte(auditLogs.createdAt, since24h)
          )
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.userId, userId),
            eq(auditLogs.status, "error"),
            gte(auditLogs.createdAt, since24h)
          )
        ),
    ]);

  const providers = getAvailableProviders();
  const shouldProbe = new URL(request.url).searchParams.get("probe") === "1";
  let probeResults: Array<{ provider: string; model: string; ok: boolean; error?: string; latencyMs: number }> | undefined;
  if (shouldProbe) {
    probeResults = await Promise.all(
      providers.map(async (prov) => {
        const t0 = Date.now();
        const resolved = resolveAIModel(prov, "fast");
        try {
          const r = await generateText({
            model: resolved.model,
            prompt: "Reply with OK",
            maxOutputTokens: 256,
            abortSignal: AbortSignal.timeout(10_000),
          });
          return {
            provider: prov,
            model: resolved.modelId,
            ok: Boolean(r.text?.trim()),
            latencyMs: Date.now() - t0,
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return {
            provider: prov,
            model: resolved.modelId,
            ok: false,
            error: msg.slice(0, 260),
            latencyMs: Date.now() - t0,
          };
        }
      })
    );
  }
  const envDefault = process.env.SAMIRA_DEFAULT_PROVIDER as
    | AIProviderName
    | undefined;
  const defaultProvider =
    envDefault && providers.includes(envDefault)
      ? envDefault
      : (providers[0] ?? "cloudflare");

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    ...(probeResults ? { probeResults } : {}),
    database: {
      healthy: dbHealthy,
      latencyMs: dbLatencyMs,
    },
    ai: {
      providers,
      providerHealth: providers.map((provider) => ({
        provider,
        healthy: globalProviderHealth.isHealthy(provider),
      })),
      defaultProvider,
      usedToday: budget.usedToday,
      limit: budget.limit,
      warning80: budget.warning80,
    },
    security24h: {
      deniedCount: Number(deniedRow[0]?.count ?? 0),
      errorCount: Number(errorRow[0]?.count ?? 0),
    },
    recentAudits,
    recentAgents,
  });
}
