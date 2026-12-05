import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { parseJsonBody } from "@/lib/validation";

const createTaskSchema = z.object({
  workspaceType: z.enum(["personal", "business"]).default("personal"),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(1000).optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  dueAt: z.string().datetime({ offset: true }).or(z.string().date()).optional(),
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

  const parsed = await parseJsonBody(request, createTaskSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const [created] = await db
    .insert(tasks)
    .values({
      userId: session.user.id,
      workspaceType: parsed.data.workspaceType,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      priority: parsed.data.priority,
      dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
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
