import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";

const createTaskSchema = z.object({
  workspaceType: z.enum(["personal", "business"]).default("personal"),
  title: z.string().min(2).max(200),
  description: z.string().max(1000).optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
});

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const workspace = searchParams.get("workspace");

  const conditions = [eq(tasks.userId, session.user.id)];
  if (workspace === "personal" || workspace === "business") {
    conditions.push(eq(tasks.workspaceType, workspace));
  }

  const rows = await db
    .select()
    .from(tasks)
    .where(and(...conditions))
    .orderBy(desc(tasks.createdAt))
    .limit(50);

  return NextResponse.json({ tasks: rows });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid task payload." }, { status: 400 });
  }

  const [created] = await db
    .insert(tasks)
    .values({
      userId: session.user.id,
      workspaceType: parsed.data.workspaceType,
      title: parsed.data.title.trim(),
      description: parsed.data.description?.trim() ?? null,
      priority: parsed.data.priority,
      status: "pending",
    })
    .returning();

  await recordAuditLog({
    userId: session.user.id,
    workspaceType: parsed.data.workspaceType,
    action: "TASK_CREATE",
    resource: `task:${created.id}`,
    status: "success",
    metadata: { title: created.title },
  });

  return NextResponse.json({ task: created }, { status: 201 });
}
