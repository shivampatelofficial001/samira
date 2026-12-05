import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { actionApprovals, tasks, workflowRuns } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";

import { classifyActionRisk, type RiskLevel } from "./risk";
export { classifyActionRisk, type RiskLevel };

export async function proposeGuardedAction(input: {
  userId: string;
  workspaceType: "personal" | "business";
  actionType: string;
  title: string;
  previewPayload: Record<string, unknown>;
  rollbackData?: Record<string, unknown>;
}) {
  const riskLevel = classifyActionRisk(input.actionType);

  const [created] = await db
    .insert(actionApprovals)
    .values({
      userId: input.userId,
      workspaceType: input.workspaceType,
      actionType: input.actionType,
      title: input.title,
      riskLevel,
      previewPayload: input.previewPayload,
      rollbackData: input.rollbackData ?? null,
      approvalStatus: "pending",
      executionStatus: "queued",
    })
    .returning();

  await recordAuditLog({
    userId: input.userId,
    workspaceType: input.workspaceType,
    action: "GUARDIAN_ACTION_PROPOSED",
    resource: `approval:${created.id}`,
    status: "success",
    metadata: { actionType: input.actionType, riskLevel },
  });

  return created;
}

export async function decideGuardedAction(input: {
  userId: string;
  approvalId: string;
  decision: "approved" | "rejected";
}) {
  const [existing] = await db
    .select()
    .from(actionApprovals)
    .where(
      and(
        eq(actionApprovals.id, input.approvalId),
        eq(actionApprovals.userId, input.userId)
      )
    )
    .limit(1);

  if (!existing) {
    return null;
  }

  // Idempotency guard: prevent re-approving or toggling an already decided action
  if (existing.approvalStatus !== "pending") {
    return existing;
  }

  let executionStatus = "cancelled";

  if (input.decision === "approved") {
    if (existing.actionType === "create_task") {
      const taskTitle =
        typeof existing.previewPayload?.title === "string"
          ? existing.previewPayload.title
          : existing.title;
      await db.insert(tasks).values({
        userId: input.userId,
        workspaceType: existing.workspaceType,
        title: taskTitle,
        priority: "medium",
        status: "pending",
      });
      executionStatus = "executed";
    } else if (existing.actionType === "workflow_run") {
      const runId = existing.previewPayload?.runId;
      if (typeof runId === "string") {
        await db
          .update(workflowRuns)
          .set({
            status: "completed",
            logs: [
              `Approved via Action Guardian (${existing.id}) and completed.`,
            ],
            completedAt: new Date(),
          })
          .where(
            and(
              eq(workflowRuns.id, runId),
              eq(workflowRuns.userId, input.userId)
            )
          );
      }
      executionStatus = "executed";
    } else {
      executionStatus = "approved_awaiting_connector";
    }
  } else if (existing.actionType === "workflow_run") {
    const runId = existing.previewPayload?.runId;
    if (typeof runId === "string") {
      await db
        .update(workflowRuns)
        .set({
          status: "failed",
          logs: [`Rejected in Action Guardian (${existing.id}).`],
          completedAt: new Date(),
        })
        .where(
          and(
            eq(workflowRuns.id, runId),
            eq(workflowRuns.userId, input.userId)
          )
        );
    }
  }

  const [updated] = await db
    .update(actionApprovals)
    .set({
      approvalStatus: input.decision,
      executionStatus,
      decidedAt: new Date(),
    })
    .where(
      and(
        eq(actionApprovals.id, input.approvalId),
        eq(actionApprovals.userId, input.userId),
        eq(actionApprovals.approvalStatus, "pending")
      )
    )
    .returning();

  await recordAuditLog({
    userId: input.userId,
    workspaceType: existing.workspaceType as "personal" | "business",
    action:
      input.decision === "approved"
        ? "GUARDIAN_ACTION_APPROVED"
        : "GUARDIAN_ACTION_REJECTED",
    resource: `approval:${existing.id}`,
    status: input.decision === "approved" ? "success" : "denied",
    metadata: {
      actionType: existing.actionType,
      riskLevel: existing.riskLevel,
      executionStatus,
    },
  });

  return updated ?? existing;
}
