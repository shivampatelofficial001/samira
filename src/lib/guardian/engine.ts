import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { actionApprovals, tasks, workflowRuns } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { isSafeGithubRepo } from "@/lib/validation";
import { sendTransactionalEmail } from "@/lib/email/resend";
import { executeWorkflowRun } from "@/lib/workflows/engine";

import { classifyActionRisk, type RiskLevel } from "./risk";
export { classifyActionRisk, type RiskLevel };

const OWNER_ONLY_ACTION_TYPES = new Set(["send_email", "create_github_issue"]);

export async function proposeGuardedAction(input: {
  userId: string;
  workspaceType: "personal" | "business";
  actionType: string;
  title: string;
  previewPayload: Record<string, unknown>;
  rollbackData?: Record<string, unknown>;
}) {
  if (input.actionType === "create_github_issue") {
    const repo = String(input.previewPayload?.repo ?? "");
    if (!isSafeGithubRepo(repo)) {
      throw new Error("Invalid GitHub repository format.");
    }
  }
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

/**
 * Concurrency-safe Action Guardian decision handler.
 * Atomically transitions approvalStatus from 'pending' -> 'approved'/'rejected'
 * BEFORE executing any side effect, preventing race conditions & duplicate runs.
 */
export async function decideGuardedAction(input: {
  userId: string;
  approvalId: string;
  decision: "approved" | "rejected";
  isOwner?: boolean;
}) {
  if (input.decision === "approved" && !input.isOwner) {
    const [pendingCheck] = await db
      .select({
        id: actionApprovals.id,
        actionType: actionApprovals.actionType,
        workspaceType: actionApprovals.workspaceType,
        riskLevel: actionApprovals.riskLevel,
      })
      .from(actionApprovals)
      .where(
        and(
          eq(actionApprovals.id, input.approvalId),
          eq(actionApprovals.userId, input.userId),
          eq(actionApprovals.approvalStatus, "pending")
        )
      )
      .limit(1);

    if (pendingCheck && OWNER_ONLY_ACTION_TYPES.has(pendingCheck.actionType)) {
      await recordAuditLog({
        userId: input.userId,
        workspaceType: pendingCheck.workspaceType as "personal" | "business",
        action: "GUARDIAN_ACTION_DENIED",
        resource: `approval:${pendingCheck.id}`,
        status: "denied",
        metadata: {
          actionType: pendingCheck.actionType,
          riskLevel: pendingCheck.riskLevel,
          reason: "owner_role_required",
        },
      });
      return { forbidden: true as const };
    }
  }

  const initialExecutionStatus =
    input.decision === "approved" ? "executing" : "cancelled";

  // 1. Atomic claim FIRST
  const [claimed] = await db
    .update(actionApprovals)
    .set({
      approvalStatus: input.decision,
      executionStatus: initialExecutionStatus,
      decidedAt: new Date(),
      executionStartedAt: input.decision === "approved" ? new Date() : null,
    })
    .where(
      and(
        eq(actionApprovals.id, input.approvalId),
        eq(actionApprovals.userId, input.userId),
        eq(actionApprovals.approvalStatus, "pending")
      )
    )
    .returning();

  if (!claimed) {
    // Either approval doesn't exist or another concurrent request already claimed it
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

    return existing ?? null;
  }

  let finalExecutionStatus = initialExecutionStatus;
  let updatedRollbackData: Record<string, unknown> | null =
    (claimed.rollbackData as Record<string, unknown> | null) ?? null;

  if (input.decision === "rejected") {
    if (claimed.actionType === "workflow_run") {
      const runId = claimed.previewPayload?.runId;
      if (typeof runId === "string") {
        await db
          .update(workflowRuns)
          .set({
            status: "failed",
            logs: [`Rejected in Action Guardian (${claimed.id}).`],
            errorMessage: "Rejected in Action Guardian.",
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
  } else {
    // Claimed as approved — now safely execute
    try {
      if (claimed.actionType === "create_task") {
        const taskTitle =
          typeof claimed.previewPayload?.title === "string"
            ? claimed.previewPayload.title
            : claimed.title;
        const [createdTask] = await db
          .insert(tasks)
          .values({
            userId: input.userId,
            workspaceType: claimed.workspaceType,
            title: taskTitle,
            priority: "medium",
            status: "pending",
          })
          .returning({ id: tasks.id });
        if (createdTask?.id) {
          updatedRollbackData = {
            ...(updatedRollbackData ?? {}),
            createdTaskId: createdTask.id,
          };
        }
        finalExecutionStatus = "executed";
      } else if (claimed.actionType === "create_github_issue") {
      const repo = String(claimed.previewPayload?.repo ?? "");
      const issueTitle = String(claimed.previewPayload?.title ?? claimed.title);
      const issueBody = String(claimed.previewPayload?.body ?? "");
      const ghToken = process.env.GITHUB_TOKEN;
      if (!ghToken || !isSafeGithubRepo(repo)) {
        finalExecutionStatus = "failed";
      } else {
        const [owner, repoSlug] = repo.split("/");
        const ghRes = await fetch(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoSlug)}/issues`,
          {
          method: "POST",
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${ghToken}`,
            "User-Agent": "Samira-AI-OS",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ title: issueTitle, body: issueBody }),
          signal: AbortSignal.timeout(8000),
        });
        finalExecutionStatus = ghRes.ok ? "executed" : "failed";
      }
    } else if (claimed.actionType === "send_email") {
      const to = String(claimed.previewPayload?.to ?? "");
      const subject = String(claimed.previewPayload?.subject ?? "");
      const text = String(claimed.previewPayload?.text ?? "");
      const sent = await sendTransactionalEmail({ to, subject, text });
      finalExecutionStatus = sent.ok ? "executed" : "failed";
    } else if (claimed.actionType === "workflow_run") {
        const workflowId = claimed.previewPayload?.workflowId;
        const runId = claimed.previewPayload?.runId;
        if (typeof workflowId === "string" && typeof runId === "string") {
          const report = await executeWorkflowRun({
            workflowId,
            runId,
            userId: input.userId,
          });
          finalExecutionStatus =
            report.status === "completed" ? "executed" : "failed";
        } else {
          finalExecutionStatus = "failed";
        }
      } else {
        finalExecutionStatus = "approved_awaiting_connector";
      }
    } catch (error) {
      console.error("[Guardian] Execution failed:", error);
      finalExecutionStatus = "failed";
    }

    await db
      .update(actionApprovals)
      .set({
        executionStatus: finalExecutionStatus,
        rollbackData: updatedRollbackData,
      })
      .where(eq(actionApprovals.id, claimed.id));
  }

  await recordAuditLog({
    userId: input.userId,
    workspaceType: claimed.workspaceType as "personal" | "business",
    action:
      input.decision === "approved"
        ? "GUARDIAN_ACTION_APPROVED"
        : "GUARDIAN_ACTION_REJECTED",
    resource: `approval:${claimed.id}`,
    status: input.decision === "approved" ? "success" : "denied",
    metadata: {
      actionType: claimed.actionType,
      riskLevel: claimed.riskLevel,
      executionStatus: finalExecutionStatus,
    },
  });

  return {
    ...claimed,
    executionStatus: finalExecutionStatus,
  };
}


const REVERSIBLE_ACTION_TYPES = new Set(["create_task"]);

export async function rollbackGuardedAction(input: {
  userId: string;
  approvalId: string;
  isOwner?: boolean;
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

  if (existing.executionStatus !== "executed") {
    return {
      error: "Only executed actions can be rolled back.",
      status: 409 as const,
    };
  }

  if (!REVERSIBLE_ACTION_TYPES.has(existing.actionType)) {
    return {
      error: "This action type is not safely reversible.",
      status: 422 as const,
    };
  }

  const rollbackData =
    (existing.rollbackData as Record<string, unknown> | null) ?? {};
  const createdTaskId = rollbackData.createdTaskId;
  if (typeof createdTaskId !== "string" || !createdTaskId) {
    return {
      error: "Rollback metadata is missing for this action.",
      status: 422 as const,
    };
  }

  const [deletedTask] = await db
    .delete(tasks)
    .where(and(eq(tasks.id, createdTaskId), eq(tasks.userId, input.userId)))
    .returning({ id: tasks.id });

  const [updated] = await db
    .update(actionApprovals)
    .set({
      executionStatus: "rolled_back",
      rollbackData: {
        ...rollbackData,
        rolledBackAt: new Date().toISOString(),
        deletedTaskVerified: Boolean(deletedTask?.id),
      },
    })
    .where(
      and(
        eq(actionApprovals.id, existing.id),
        eq(actionApprovals.userId, input.userId)
      )
    )
    .returning();

  await recordAuditLog({
    userId: input.userId,
    workspaceType: existing.workspaceType as "personal" | "business",
    action: "GUARDIAN_ACTION_ROLLBACK",
    resource: `approval:${existing.id}`,
    status: "success",
    metadata: {
      actionType: existing.actionType,
      createdTaskId,
      deletedTaskVerified: Boolean(deletedTask?.id),
      isOwner: Boolean(input.isOwner),
    },
  });

  return { approval: updated, status: 200 as const };
}
