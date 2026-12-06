import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { memories, tasks, workflowRuns, workflows } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { generateDailyBriefing } from "@/lib/proactive/briefing";
import {
  executeWorkflowSteps,
  type StepHandler,
  type WorkflowExecutionReport,
  type WorkflowStepInput,
} from "./runner.ts";

export { executeWorkflowSteps, type WorkflowExecutionReport, type WorkflowStepInput };

export async function executeWorkflowRun(params: {
  workflowId: string;
  runId: string;
  userId: string;
}): Promise<WorkflowExecutionReport & { runStatus: "completed" | "completed_with_warnings" | "failed" | "cancelled" | "already_processed" }> {
  // Atomically claim the workflow run before executing any step
  const now = new Date();
  const [claimedRun] = await db
    .update(workflowRuns)
    .set({
      status: "running",
      startedAt: now,
      heartbeatAt: now,
    })
    .where(
      and(
        eq(workflowRuns.id, params.runId),
        eq(workflowRuns.workflowId, params.workflowId),
        eq(workflowRuns.userId, params.userId),
        inArray(workflowRuns.status, ["pending_approval", "queued"])
      )
    )
    .returning();

  if (!claimedRun) {
    return {
      status: "failed",
      runStatus: "already_processed",
      stepResults: [],
      logs: ["Workflow run was already claimed or executed."],
      errorMessage: "Run already processed.",
    };
  }

  const [wf] = await db
    .select()
    .from(workflows)
    .where(and(eq(workflows.id, params.workflowId), eq(workflows.userId, params.userId)))
    .limit(1);

  if (!wf || wf.enabled !== 1) {
    const errorMessage = !wf ? "Workflow not found." : "Workflow is disabled.";
    await db
      .update(workflowRuns)
      .set({
        status: "failed",
        logs: [...(claimedRun.logs ?? []), errorMessage],
        errorMessage,
        completedAt: new Date(),
      })
      .where(eq(workflowRuns.id, claimedRun.id));

    return {
      status: "failed",
      runStatus: "failed",
      stepResults: [],
      logs: [errorMessage],
      errorMessage,
    };
  }

  const workspaceType =
    wf.workspaceType === "personal" ? "personal" : "business";

  const handlers: Record<string, StepHandler> = {
    create_task: async (step) => {
      const title =
        (typeof step.detail === "string" && step.detail.trim()) ||
        (typeof step.action === "string" && step.action.trim()) ||
        `Task from ${wf.name}`;
      const [created] = await db
        .insert(tasks)
        .values({
          userId: params.userId,
          workspaceType,
          title: title.slice(0, 180),
          priority: "medium",
          status: "pending",
        })
        .returning({ id: tasks.id, title: tasks.title });
      return { output: `Created task "${created.title}" (${created.id})` };
    },
    save_memory: async (step) => {
      const content =
        (typeof step.detail === "string" && step.detail.trim()) ||
        (typeof step.action === "string" && step.action.trim()) ||
        `Workflow "${wf.name}" note`;
      const [created] = await db
        .insert(memories)
        .values({
          userId: params.userId,
          workspaceType,
          category: workspaceType === "business" ? "business" : "fact",
          title: `Workflow: ${wf.name}`.slice(0, 110),
          content: content.slice(0, 1800),
          importance: 3,
          reviewStatus: "approved",
        })
        .returning({ id: memories.id });
      return { output: `Saved workspace memory (${created.id})` };
    },
    generate_briefing: async () => {
      const briefing = await generateDailyBriefing(params.userId, workspaceType);
      return {
        output: `Briefing generated (${briefing.summary.openTasksCount} open tasks, ${briefing.summary.pendingApprovalsCount} pending approvals)`,
      };
    },
    audit_checkpoint: async (step, idx) => {
      await recordAuditLog({
        userId: params.userId,
        workspaceType,
        action: "WORKFLOW_STEP_CHECKPOINT",
        resource: `workflow:${wf.id}:run:${claimedRun.id}:step:${idx + 1}`,
        status: "success",
        metadata: {
          stepAction: step.action ?? step.type ?? "checkpoint",
          detail: step.detail ?? null,
        },
      });
      return { output: "Audit checkpoint recorded." };
    },
  };

  const baseLogs = [...(claimedRun.logs ?? [])];
  const report = await executeWorkflowSteps({
    steps: (wf.steps ?? []) as WorkflowStepInput[],
    handlers,
    shouldCancel: async () => {
      const [latest] = await db
        .select({ status: workflowRuns.status })
        .from(workflowRuns)
        .where(eq(workflowRuns.id, claimedRun.id))
        .limit(1);
      return latest?.status === "cancelled";
    },
    onStepProgress: async (stepResults, stepLogs) => {
      await db
        .update(workflowRuns)
        .set({
          stepResults,
          logs: [...baseLogs, ...stepLogs],
          heartbeatAt: new Date(),
        })
        .where(eq(workflowRuns.id, claimedRun.id));
    },
  });

  const combinedLogs = [...(claimedRun.logs ?? []), ...report.logs];

  await db
    .update(workflowRuns)
    .set({
      status: report.status,
      logs: combinedLogs,
      stepResults: report.stepResults,
      errorMessage: report.errorMessage,
      completedAt: new Date(),
    })
    .where(eq(workflowRuns.id, claimedRun.id));

  await db
    .update(workflows)
    .set({ lastRunAt: new Date() })
    .where(eq(workflows.id, wf.id));

  await recordAuditLog({
    userId: params.userId,
    workspaceType,
    action: report.status === "completed" ? "WORKFLOW_RUN_COMPLETED" : "WORKFLOW_RUN_FAILED",
    resource: `workflow:${wf.id}:run:${claimedRun.id}`,
    status: report.status === "completed" ? "success" : "error",
    metadata: {
      stepsExecuted: report.stepResults.length,
      errorMessage: report.errorMessage,
    },
  });

  return {
    ...report,
    runStatus: report.status,
  };
}
