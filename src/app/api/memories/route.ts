import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { memories } from "@/db/schema";
import { saveMemory } from "@/lib/memory/engine";
import { escapeIlikePattern, parseJsonBody } from "@/lib/validation";

const createMemorySchema = z.object({
  workspaceType: z.enum(["personal", "business"]).default("personal"),
  category: z
    .enum([
      "preference",
      "decision",
      "project",
      "business",
      "relationship",
      "fact",
    ])
    .default("fact"),
  title: z.string().min(2).max(120),
  content: z.string().min(2).max(2000),
  importance: z.number().int().min(1).max(5).default(4),
  isPinned: z.boolean().default(false),
  reviewStatus: z.enum(["approved", "pending_review", "rejected"]).default("approved"),
});

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const workspace = searchParams.get("workspace");
  const q = searchParams.get("q")?.trim();

  const conditions = [eq(memories.userId, session.user.id)];
  if (workspace === "personal" || workspace === "business") {
    conditions.push(eq(memories.workspaceType, workspace));
  }
  const reviewFilter = searchParams.get("reviewStatus");
  if (reviewFilter === "approved" || reviewFilter === "pending_review" || reviewFilter === "rejected") {
    conditions.push(eq(memories.reviewStatus, reviewFilter));
  }
  if (q) {
    const pattern = `%${escapeIlikePattern(q)}%`;
    conditions.push(
      or(ilike(memories.title, pattern), ilike(memories.content, pattern))!
    );
  }

  const rows = await db
    .select({
      id: memories.id,
      workspaceType: memories.workspaceType,
      category: memories.category,
      title: memories.title,
      content: memories.content,
      importance: memories.importance,
      isPinned: memories.isPinned,
      reviewStatus: memories.reviewStatus,
      createdAt: memories.createdAt,
      updatedAt: memories.updatedAt,
    })
    .from(memories)
    .where(and(...conditions))
    .orderBy(desc(memories.isPinned), desc(memories.updatedAt))
    .limit(50);

  return NextResponse.json({ memories: rows });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = await parseJsonBody(request, createMemorySchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const created = await saveMemory({
    userId: session.user.id,
    ...parsed.data,
  });

  return NextResponse.json({ memory: created }, { status: 201 });
}
