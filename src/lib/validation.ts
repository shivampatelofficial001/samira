import { NextResponse } from "next/server";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";

const uuidSchema = z.string().uuid();

export function isValidUuid(value: string): boolean {
  return uuidSchema.safeParse(value).success;
}

export function isSafeGithubRepo(repo: string): boolean {
  if (!repo || repo.includes("..")) return false;
  return /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo);
}

export function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function extractClientIp(request: Request): string {
  // Prefer platform-verified headers (Vercel / Cloudflare) over spoofable x-forwarded-for
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp) return vercelIp.slice(0, 64);
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp.slice(0, 64);
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || "unknown").slice(0, 64);
}

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>
): Promise<{ data: T } | { errorResponse: NextResponse }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      errorResponse: NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      ),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      errorResponse: NextResponse.json(
        {
          error: "Validation failed.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      ),
    };
  }

  return { data: parsed.data };
}

/**
 * Fail-closed database-backed rate limiter.
 * Supports IP-based, user-based, and metadata email-based throttling.
 * If the database check fails, it denies the request rather than failing open.
 */
export async function checkDbRateLimit(params: {
  action: string | string[];
  ipAddress?: string;
  userId?: string;
  email?: string;
  maxAttempts: number;
  windowMinutes: number;
}): Promise<boolean> {
  try {
    const since = new Date(Date.now() - params.windowMinutes * 60_000);
    const actions = Array.isArray(params.action)
      ? params.action
      : [params.action];

    const conditions = [
      inArray(auditLogs.action, actions),
      gte(auditLogs.createdAt, since),
    ];

    if (params.ipAddress) {
      conditions.push(eq(auditLogs.ipAddress, params.ipAddress));
    }
    if (params.userId) {
      conditions.push(eq(auditLogs.userId, params.userId));
    }
    if (params.email) {
      conditions.push(sql`${auditLogs.metadata}->>'email' = ${params.email}`);
    }

    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(auditLogs)
      .where(and(...conditions));

    return Number(row?.count ?? 0) < params.maxAttempts;
  } catch (error) {
    console.error("[RateLimit] Fail-closed due to DB error:", error);
    return false;
  }
}

export async function checkAtomicRateLimit(params: {
  key: string;
  maxAttempts: number;
  windowSeconds: number;
}): Promise<boolean> {
  try {
    const windowSecs = Math.max(1, Math.floor(params.windowSeconds));
    const res = await db.execute(sql`
      INSERT INTO rate_limits (key, window_start, count)
      VALUES (${params.key}, now(), 1)
      ON CONFLICT (key) DO UPDATE
      SET
        count = CASE
          WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSecs})
            THEN 1
          ELSE rate_limits.count + 1
        END,
        window_start = CASE
          WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSecs})
            THEN now()
          ELSE rate_limits.window_start
        END
      RETURNING count
    `);
    const rows = (res as { rows?: Array<{ count?: number }> }).rows ?? [];
    const count = Number(rows[0]?.count ?? 1);
    return count <= params.maxAttempts;
  } catch (error) {
    console.error("[AtomicRateLimit] Fail-closed due to DB error:", error);
    return false;
  }
}

export function isOwnerSession(
  session: { user?: { role?: string | null } } | null | undefined
): boolean {
  return session?.user?.role === "owner";
}
