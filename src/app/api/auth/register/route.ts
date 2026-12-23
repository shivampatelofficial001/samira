import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { isEmailAllowedHybrid } from "@/lib/auth/signup-access";
import {
  checkDbRateLimit,
  extractClientIp,
  parseJsonBody,
} from "@/lib/validation";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(12).max(128),
});

function isEmailAllowedForSignup(email: string, existingUserCount: number): boolean {
  const allowlist = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (allowlist.length > 0) {
    return allowlist.includes(email);
  }
  return existingUserCount === 0;
}

export async function POST(request: Request) {
  const ip = extractClientIp(request);

  const allowedByIp = await checkDbRateLimit({
    action: ["AUTH_REGISTER_DENIED", "AUTH_REGISTER"],
    ipAddress: ip,
    maxAttempts: 5,
    windowMinutes: 15,
  });

  if (!allowedByIp) {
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

  const allowedByAccount = await checkDbRateLimit({
    action: ["AUTH_REGISTER_DENIED", "AUTH_REGISTER"],
    email,
    maxAttempts: 3,
    windowMinutes: 15,
  });

  if (!allowedByAccount) {
    return NextResponse.json(
      { error: "Too many registration attempts for this email. Please wait." },
      { status: 429 }
    );
  }

  try {
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users);
    const totalUsers = Number(countRow?.count ?? 0);

    if (!(await isEmailAllowedHybrid(email, totalUsers))) {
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

    const assignedRole = totalUsers === 0 ? "owner" : "user";
    const newUserId = crypto.randomUUID();
    let createdUser: { id: string; name: string | null; email: string } | undefined;

    try {
      const cteResult = await db.execute(sql`
        WITH ins_user AS (
          INSERT INTO "users" ("id", "name", "email", "password_hash", "role", "preferred_language")
          VALUES (${newUserId}, ${name}, ${email}, ${passwordHash}, ${assignedRole}, 'gu')
          RETURNING "id", "name", "email"
        ),
        ins_ws AS (
          INSERT INTO "workspaces" ("user_id", "name", "type", "description")
          SELECT "id", v.name, v.type, v.description
          FROM ins_user,
          (VALUES
            ('Personal Workspace', 'personal', 'Personal tasks, reminders, and private notes.'),
            ('Alphabet Infosystems', 'business', 'Business operations, client projects, and software workflows.')
          ) AS v(name, type, description)
        )
        SELECT "id", "name", "email" FROM ins_user
      `);
      const row = cteResult.rows?.[0] as
        | { id: string; name: string | null; email: string }
        | undefined;
      createdUser = row;
    } catch (dbErr) {
      const msg = dbErr instanceof Error ? dbErr.message : "";
      if (msg.includes("idx_users_single_owner") || msg.includes("duplicate")) {
        return NextResponse.json(
          { error: "Registration is invite-only." },
          { status: 403 }
        );
      }
      throw dbErr;
    }

    if (!createdUser) {
      return NextResponse.json(
        { error: "Unable to complete registration." },
        { status: 500 }
      );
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
