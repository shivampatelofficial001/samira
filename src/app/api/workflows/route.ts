import { NextResponse } from "next/server";
import { and, desc, eq, lt } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { workflowRuns, workflows } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { parseJsonBody } from "@/lib/validation";

const createWorkflowSchema = z.object({
  workspaceType: z.enum(["personal", "business"]).default("business"),
  name: z.string().trim().min(2).max(120),
  triggerType: z.enum(["manual", "scheduled"]).default("manual"),
  requiresApproval: z.boolean().default(true),
  steps: z
    .array(
      z.object({
        action: z.string().min(2).max(120),
        detail: z.string().max(500).optional(),
      })
    )
    .min(1)
    .max(10),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [items, runs] = await Promise.all([
    db
      .select()
      .from(workflows)
      .where(eq(workflows.userId, session.user.id))
      .orderBy(desc(workflows.createdAt))
      .limit(20),
    db
      .select()
      .from(workflowRuns)
      .where(eq(workflowRuns.userId, session.user.id))
      .orderBy(desc(workflowRuns.createdAt))
      .limit(20),
  ]);

  return NextResponse.json({ workflows: items, runs });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = await parseJsonBody(request, createWorkflowSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const [created] = await db
    .insert(workflows)
    .values({
      userId: session.user.id,
      workspaceType: parsed.data.workspaceType,
      name: parsed.data.name,
      triggerType: parsed.data.triggerType,
      steps: parsed.data.steps,
      requiresApproval: parsed.data.requiresApproval ? 1 : 0,
      enabled: 1,
    })
    .returning();

  await recordAuditLog({
    userId: session.user.id,
    workspaceType: parsed.data.workspaceType,
    action: "WORKFLOW_CREATE",
    resource: `workflow:${created.id}`,
    status: "success",
    metadata: { name: created.name },
  });

  return NextResponse.json({ workflow: created }, { status: 201 });
}
