import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { actionApprovals } from "@/db/schema";
import { proposeGuardedAction } from "@/lib/guardian/engine";

const proposeSchema = z.object({
  workspaceType: z.enum(["personal", "business"]).default("business"),
  actionType: z.string().min(2).max(80),
  title: z.string().min(2).max(200),
  previewPayload: z.record(z.string(), z.unknown()).default({}),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select()
    .from(actionApprovals)
    .where(eq(actionApprovals.userId, session.user.id))
    .orderBy(desc(actionApprovals.createdAt))
    .limit(30);

  return NextResponse.json({ approvals: rows });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = proposeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid approval request." }, { status: 400 });
  }

  const created = await proposeGuardedAction({
    userId: session.user.id,
    ...parsed.data,
  });

  return NextResponse.json({ approval: created }, { status: 201 });
}
