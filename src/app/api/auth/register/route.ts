import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users, workspaces } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { checkDbRateLimit, parseJsonBody } from "@/lib/validation";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(8).max(128),
});

function isEmailAllowedForSignup(email: string, existingUserCount: number): boolean {
  const allowlist = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (allowlist.length > 0) {
    return allowlist.includes(email);
  }
  // If ALLOWED_EMAILS is unset, only allow initial bootstrap (0 users)
  return existingUserCount === 0;
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  const allowedByRate = await checkDbRateLimit({
    action: "AUTH_REGISTER_DENIED",
    ipAddress: ip,
    maxAttempts: 5,
    windowMinutes: 15,
  });

  if (!allowedByRate) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429 }
    );
  }

  const parsed = await parseJsonBody(request, registerSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const { name, email, password } = parsed.data;

  try {
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users);
    const totalUsers = Number(countRow?.count ?? 0);

    if (!isEmailAllowedForSignup(email, totalUsers)) {
      await recordAuditLog({
        action: "AUTH_REGISTER_DENIED",
        resource: "auth:register",
        status: "denied",
        ipAddress: ip,
        metadata: { email, reason: "registration_restricted" },
      });
      return NextResponse.json(
        { error: "Registration is invite-only." },
        { status: 403 }
      );
    }

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      await recordAuditLog({
        action: "AUTH_REGISTER_DENIED",
        resource: "auth:register",
        status: "denied",
        ipAddress: ip,
        metadata: { email, reason: "duplicate" },
      });
      return NextResponse.json(
        { error: "Unable to complete registration." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [createdUser] = await db
      .insert(users)
      .values({
        name,
        email,
        passwordHash,
        role: totalUsers === 0 ? "owner" : "user",
        preferredLanguage: "gu",
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
      });

    try {
      await db.insert(workspaces).values([
        {
          userId: createdUser.id,
          name: "Personal Workspace",
          type: "personal",
          description: "Personal tasks, reminders, and private notes.",
        },
        {
          userId: createdUser.id,
          name: "Alphabet Infosystems",
          type: "business",
          description: "Business operations, client projects, and software workflows.",
        },
      ]);
    } catch (wsError) {
      await db.delete(users).where(eq(users.id, createdUser.id));
      throw wsError;
    }

    await recordAuditLog({
      userId: createdUser.id,
      action: "AUTH_REGISTER",
      resource: "auth:register",
      status: "success",
      ipAddress: ip,
      metadata: { email: createdUser.email },
    });

    return NextResponse.json({ user: createdUser }, { status: 201 });
  } catch (error) {
    console.error("[Register] Error:", error);
    return NextResponse.json(
      { error: "Registration failed. Please try again." },
      { status: 500 }
    );
  }
}
