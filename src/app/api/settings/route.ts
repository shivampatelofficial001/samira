import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { parseJsonBody } from "@/lib/validation";

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  preferredLanguage: z.enum(["gu", "hi", "en"]),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      preferredLanguage: users.preferredLanguage,
    })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = await parseJsonBody(request, settingsSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const [updated] = await db
    .update(users)
    .set({
      name: parsed.data.name,
      preferredLanguage: parsed.data.preferredLanguage,
      updatedAt: new Date(),
    })
    .where(eq(users.id, session.user.id))
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      preferredLanguage: users.preferredLanguage,
    });

  await recordAuditLog({
    userId: session.user.id,
    action: "SETTINGS_UPDATE",
    resource: "user:profile",
    status: "success",
    metadata: { preferredLanguage: parsed.data.preferredLanguage },
  });

  return NextResponse.json({ user: updated });
}
