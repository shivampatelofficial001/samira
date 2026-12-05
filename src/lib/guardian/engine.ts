import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { actionApprovals, tasks } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";

export type RiskLevel = "low" | "medium" | "high" | "critical";

export function classifyActionRisk(actionType: string): RiskLevel {
  const normalized = actionType.toLowerCase();
  if (normalized.includes("financial") || normalized.includes("payment")) {
    return "critical";
  }
  if (
    normalized.includes("send_email") ||
    normalized.includes("delete") ||
    normalized.includes("github_push") ||
    normalized.includes("external")
  ) {
    return "high";
  }
  if (normalized.includes("workflow") || normalized.includes("update")) {
    return "medium";
  }
  return "low";
}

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

  let executionStatus = "rolled_back";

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
    } else {
      executionStatus = "approved_awaiting_connector";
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
        eq(actionApprovals.userId, input.userId)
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

  return updated;
}
