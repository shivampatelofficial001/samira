import { NextResponse } from "next/server";
import {
  and,
  cosineDistance,
  desc,
  eq,
  ilike,
  isNotNull,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { knowledgeDocs } from "@/db/schema";
import { generateEmbedding } from "@/lib/memory/embeddings";
import { recordAuditLog } from "@/lib/audit";
import { escapeIlikePattern, parseJsonBody } from "@/lib/validation";

const createDocSchema = z.object({
  workspaceType: z.enum(["personal", "business"]).default("business"),
  category: z
    .enum(["technical", "business", "project_note", "reference"])
    .default("technical"),
  title: z.string().min(2).max(160),
  content: z.string().min(2).max(10000),
});

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const workspace = searchParams.get("workspace");

  const baseConditions = [eq(knowledgeDocs.userId, session.user.id)];
  if (workspace === "personal" || workspace === "business") {
    baseConditions.push(eq(knowledgeDocs.workspaceType, workspace));
  }

  if (q) {
    const vec = await generateEmbedding(q);
    if (vec) {
      const similarity = sql<number>`1 - (${cosineDistance(
        knowledgeDocs.embedding,
        vec
      )})`;
      const vecRows = await db
        .select({
          id: knowledgeDocs.id,
          workspaceType: knowledgeDocs.workspaceType,
          category: knowledgeDocs.category,
          title: knowledgeDocs.title,
          content: knowledgeDocs.content,
          updatedAt: knowledgeDocs.updatedAt,
          similarity,
        })
        .from(knowledgeDocs)
        .where(and(...baseConditions, isNotNull(knowledgeDocs.embedding)))
        .orderBy(desc(similarity))
        .limit(20);

      if (vecRows.length > 0) {
        return NextResponse.json({ docs: vecRows });
      }
    }

    const pattern = `%${escapeIlikePattern(q)}%`;
    baseConditions.push(
      or(ilike(knowledgeDocs.title, pattern), ilike(knowledgeDocs.content, pattern))!
    );
  }

  const rows = await db
    .select({
      id: knowledgeDocs.id,
      workspaceType: knowledgeDocs.workspaceType,
      category: knowledgeDocs.category,
      title: knowledgeDocs.title,
      content: knowledgeDocs.content,
      updatedAt: knowledgeDocs.updatedAt,
    })
    .from(knowledgeDocs)
    .where(and(...baseConditions))
    .orderBy(desc(knowledgeDocs.updatedAt))
    .limit(40);

  return NextResponse.json({ docs: rows });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = await parseJsonBody(request, createDocSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const embedding = await generateEmbedding(
    `${parsed.data.title}\n${parsed.data.content}`
  );

  const [created] = await db
    .insert(knowledgeDocs)
    .values({
      userId: session.user.id,
      workspaceType: parsed.data.workspaceType,
      category: parsed.data.category,
      title: parsed.data.title.trim(),
      content: parsed.data.content.trim(),
      embedding,
    })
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
    workspaceType: parsed.data.workspaceType,
    action: "KNOWLEDGE_CREATE",
    resource: `knowledge:${created.id}`,
    status: "success",
    metadata: { title: created.title },
  });

  return NextResponse.json({ doc: created }, { status: 201 });
}
