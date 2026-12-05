import { NextResponse } from "next/server";
import { and, eq, gte, sql } from "drizzle-orm";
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
        { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      ),
    };
  }

  return { data: parsed.data };
}

export async function checkDbRateLimit(params: {
  action: string;
  ipAddress?: string;
  maxAttempts: number;
  windowMinutes: number;
}): Promise<boolean> {
  try {
    const since = new Date(Date.now() - params.windowMinutes * 60_000);
    const conditions = [
      eq(auditLogs.action, params.action),
      gte(auditLogs.createdAt, since),
    ];
    if (params.ipAddress) {
      conditions.push(eq(auditLogs.ipAddress, params.ipAddress));
    }
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(auditLogs)
      .where(and(...conditions));

    return Number(row?.count ?? 0) < params.maxAttempts;
  } catch {
    return true;
  }
}
