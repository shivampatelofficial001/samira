import { NextResponse } from "next/server";

export const maxDuration = 60;
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { workflowRuns, workflows } from "@/db/schema";
import { proposeGuardedAction } from "@/lib/guardian/engine";
import { executeWorkflowRun } from "@/lib/workflows/engine";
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

  if (wf.enabled !== 1) {
    return NextResponse.json(
      { error: "Workflow is disabled." },
      { status: 400 }
    );
  }

  const needsApproval = wf.requiresApproval === 1;
  const initialStatus = needsApproval ? "pending_approval" : "queued";

  const [run] = await db
    .insert(workflowRuns)
    .values({
      workflowId: wf.id,
      userId: session.user.id,
      status: initialStatus,
      attemptCount: 1,
      logs: needsApproval
        ? [`Workflow "${wf.name}" queued for Action Guardian approval.`]
        : [`Workflow "${wf.name}" queued for sequential execution.`],
      stepResults: [],
    })
    .returning();

  if (needsApproval) {
    await proposeGuardedAction({
      userId: session.user.id,
      workspaceType: wf.workspaceType as "personal" | "business",
      actionType: "workflow_run",
      title: `Execute workflow: ${wf.name}`,
      previewPayload: { workflowId: wf.id, runId: run.id, steps: wf.steps },
    });

    return NextResponse.json({ run }, { status: 201 });
  }

  await executeWorkflowRun({
    workflowId: wf.id,
    runId: run.id,
    userId: session.user.id,
  });

  const [updatedRun] = await db
    .select()
    .from(workflowRuns)
    .where(eq(workflowRuns.id, run.id))
    .limit(1);

  return NextResponse.json({ run: updatedRun ?? run }, { status: 201 });
}
