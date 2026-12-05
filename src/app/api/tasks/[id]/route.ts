import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { isValidUuid, parseJsonBody } from "@/lib/validation";

const patchSchema = z.object({
  status: z.enum(["pending", "in_progress", "completed"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  title: z.string().trim().min(2).max(200).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid task ID." }, { status: 400 });
  }

  const parsed = await parseJsonBody(request, patchSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const [existing] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, session.user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  const [updated] = await db
    .update(tasks)
    .set({
      status: parsed.data.status ?? existing.status,
      priority: parsed.data.priority ?? existing.priority,
      title: parsed.data.title ?? existing.title,
      updatedAt: new Date(),
    })
    .where(and(eq(tasks.id, id), eq(tasks.userId, session.user.id)))
    .returning();

  return NextResponse.json({ task: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid task ID." }, { status: 400 });
  }

  const [deleted] = await db
    .delete(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, session.user.id)))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  await recordAuditLog({
    userId: session.user.id,
    workspaceType: deleted.workspaceType as "personal" | "business",
    action: "TASK_DELETE",
    resource: `task:${id}`,
    status: "success",
  });

  return NextResponse.json({ deleted: true });
}
