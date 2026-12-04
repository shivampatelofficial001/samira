import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { memories } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { generateEmbedding } from "@/lib/memory/embeddings";

const updateSchema = z.object({
  title: z.string().min(2).max(120).optional(),
  content: z.string().min(2).max(2000).optional(),
  category: z
    .enum([
      "preference",
      "decision",
      "project",
      "business",
      "relationship",
      "fact",
    ])
    .optional(),
  importance: z.number().int().min(1).max(5).optional(),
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
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(memories)
    .where(and(eq(memories.id, id), eq(memories.userId, session.user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Memory not found." }, { status: 404 });
  }

  const nextTitle = parsed.data.title?.trim() ?? existing.title;
  const nextContent = parsed.data.content?.trim() ?? existing.content;
  const embedding = await generateEmbedding(`${nextTitle}\n${nextContent}`);

  const [updated] = await db
    .update(memories)
    .set({
      title: nextTitle,
      content: nextContent,
      category: parsed.data.category ?? existing.category,
      importance: parsed.data.importance ?? existing.importance,
      embedding: embedding ?? existing.embedding,
      updatedAt: new Date(),
    })
    .where(and(eq(memories.id, id), eq(memories.userId, session.user.id)))
    .returning({
      id: memories.id,
      workspaceType: memories.workspaceType,
      category: memories.category,
      title: memories.title,
      content: memories.content,
      importance: memories.importance,
      updatedAt: memories.updatedAt,
    });

  await recordAuditLog({
    userId: session.user.id,
    workspaceType: existing.workspaceType as "personal" | "business",
    action: "MEMORY_UPDATE",
    resource: `memory:${id}`,
    status: "success",
  });

  return NextResponse.json({ memory: updated });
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

  const [deleted] = await db
    .delete(memories)
    .where(and(eq(memories.id, id), eq(memories.userId, session.user.id)))
    .returning({ id: memories.id, workspaceType: memories.workspaceType });

  if (!deleted) {
    return NextResponse.json({ error: "Memory not found." }, { status: 404 });
  }

  await recordAuditLog({
    userId: session.user.id,
    workspaceType: deleted.workspaceType as "personal" | "business",
    action: "MEMORY_DELETE",
    resource: `memory:${id}`,
    status: "success",
  });

  return NextResponse.json({ deleted: true });
}
