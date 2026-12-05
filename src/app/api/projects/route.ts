import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { isSafeGithubRepo, parseJsonBody } from "@/lib/validation";

const createProjectSchema = z.object({
  name: z.string().min(2).max(160),
  serviceLine: z
    .enum([
      "Website Development",
      "ERP Systems",
      "SaaS Products",
      "AI Automation",
      "Business Software Solutions",
    ])
    .default("SaaS Products"),
  clientName: z.string().max(120).optional(),
  status: z
    .enum(["planning", "active", "review", "completed"])
    .default("active"),
  githubRepo: z.string().max(160).optional(),
  summary: z.string().max(1000).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select()
    .from(projects)
    .where(eq(projects.userId, session.user.id))
    .orderBy(desc(projects.updatedAt))
    .limit(50);

  return NextResponse.json({ projects: rows });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = await parseJsonBody(request, createProjectSchema);
  if ("errorResponse" in parsed) return parsed.errorResponse;
  if (parsed.data.githubRepo && !isSafeGithubRepo(parsed.data.githubRepo)) {
    return NextResponse.json({ error: "Invalid GitHub repo format." }, { status: 400 });
  }

  const [created] = await db
    .insert(projects)
    .values({
      userId: session.user.id,
      name: parsed.data.name.trim(),
      serviceLine: parsed.data.serviceLine,
      clientName: parsed.data.clientName?.trim() || null,
      status: parsed.data.status,
      githubRepo: parsed.data.githubRepo?.trim() || null,
      summary: parsed.data.summary?.trim() || null,
    })
    .returning();

  await recordAuditLog({
    userId: session.user.id,
    workspaceType: "business",
    action: "PROJECT_CREATE",
    resource: `project:${created.id}`,
    status: "success",
    metadata: { name: created.name, serviceLine: created.serviceLine },
  });

  return NextResponse.json({ project: created }, { status: 201 });
}
