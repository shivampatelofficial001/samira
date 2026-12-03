import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, workspaces } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!name || !email || password.length < 8) {
      return NextResponse.json(
        { error: "Name, valid email, and password (min 8 chars) are required." },
        { status: 400 }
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
        role: "owner",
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
