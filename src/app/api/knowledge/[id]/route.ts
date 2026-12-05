import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { knowledgeDocs } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { generateEmbedding } from "@/lib/memory/embeddings";
import { isValidUuid, parseJsonBody } from "@/lib/validation";

const updateDocSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  content: z.string().trim().min(2).max(10000).optional(),
  category: z
    .enum(["technical", "business", "project_note", "reference"])
    .optional(),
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
    return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
  }

  const parsed = await parseJsonBody(request, updateDocSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const [existing] = await db
    .select()
    .from(knowledgeDocs)
    .where(and(eq(knowledgeDocs.id, id), eq(knowledgeDocs.userId, session.user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const nextTitle = parsed.data.title ?? existing.title;
  const nextContent = parsed.data.content ?? existing.content;
  const embedding = await generateEmbedding(`${nextTitle}\n${nextContent}`);

  const [updated] = await db
    .update(knowledgeDocs)
    .set({
      title: nextTitle,
      content: nextContent,
      category: parsed.data.category ?? existing.category,
      embedding: embedding ?? existing.embedding,
      updatedAt: new Date(),
    })
    .where(and(eq(knowledgeDocs.id, id), eq(knowledgeDocs.userId, session.user.id)))
    .returning({
      id: knowledgeDocs.id,
      workspaceType: knowledgeDocs.workspaceType,
      category: knowledgeDocs.category,
      title: knowledgeDocs.title,
      content: knowledgeDocs.content,
      updatedAt: knowledgeDocs.updatedAt,
    });

  await recordAuditLog({
    userId: session.user.id,
    workspaceType: existing.workspaceType as "personal" | "business",
    action: "KNOWLEDGE_UPDATE",
    resource: `knowledge:${id}`,
    status: "success",
  });

  return NextResponse.json({ doc: updated });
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
    return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
  }

  const [deleted] = await db
    .delete(knowledgeDocs)
    .where(and(eq(knowledgeDocs.id, id), eq(knowledgeDocs.userId, session.user.id)))
    .returning({ id: knowledgeDocs.id });

  if (!deleted) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
