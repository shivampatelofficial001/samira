import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { memories } from "@/db/schema";
import { saveMemory } from "@/lib/memory/engine";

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
  if (q) {
    const pattern = `%${q}%`;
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
      createdAt: memories.createdAt,
      updatedAt: memories.updatedAt,
    })
    .from(memories)
    .where(and(...conditions))
    .orderBy(desc(memories.updatedAt))
    .limit(50);

  return NextResponse.json({ memories: rows });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createMemorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid memory payload." },
      { status: 400 }
    );
  }

  const created = await saveMemory({
    userId: session.user.id,
    ...parsed.data,
  });

  return NextResponse.json({ memory: created }, { status: 201 });
}
