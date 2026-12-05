import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { workflowRuns, workflows } from "@/db/schema";
import { proposeGuardedAction } from "@/lib/guardian/engine";
import { isValidUuid } from "@/lib/validation";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid workflow ID." }, { status: 400 });
  }

  const [wf] = await db
    .select()
    .from(workflows)
    .where(and(eq(workflows.id, id), eq(workflows.userId, session.user.id)))
    .limit(1);

  if (!wf) {
    return NextResponse.json({ error: "Workflow not found." }, { status: 404 });
  }

  const needsApproval = wf.requiresApproval === 1;
  const runStatus = needsApproval ? "pending_approval" : "completed";

  const [run] = await db
    .insert(workflowRuns)
    .values({
      workflowId: wf.id,
      userId: session.user.id,
      status: runStatus,
      attemptCount: 1,
      logs: needsApproval
        ? [`Workflow "${wf.name}" queued for Action Guardian approval.`]
        : [`Workflow "${wf.name}" completed ${wf.steps.length} internal step(s).`],
      completedAt: needsApproval ? null : new Date(),
    })
    .returning();

  await db
    .update(workflows)
    .set({ lastRunAt: new Date() })
    .where(eq(workflows.id, wf.id));

  if (needsApproval) {
    await proposeGuardedAction({
      userId: session.user.id,
      workspaceType: wf.workspaceType as "personal" | "business",
      actionType: "workflow_run",
      title: `Execute workflow: ${wf.name}`,
      previewPayload: { workflowId: wf.id, runId: run.id, steps: wf.steps },
    });
  }

  return NextResponse.json({ run }, { status: 201 });
}
