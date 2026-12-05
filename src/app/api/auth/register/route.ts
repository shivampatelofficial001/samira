import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users, workspaces } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { checkRateLimit, parseJsonBody } from "@/lib/validation";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  if (!checkRateLimit(`register:${ip}`, 5, 60_000)) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  const parsed = await parseJsonBody(request, registerSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const { name, email, password } = parsed.data;

  try {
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
        metadata: { email, reason: "email_exists" },
      });
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [createdUser] = await db
      .insert(users)
      .values({
        name,
        email,
        passwordHash,
        role: "user",
        preferredLanguage: "gu",
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
      });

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

    await recordAuditLog({
      userId: createdUser.id,
      action: "AUTH_REGISTER",
      resource: "auth:register",
      status: "success",
      ipAddress: ip,
      metadata: { email: createdUser.email, role: "user" },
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
