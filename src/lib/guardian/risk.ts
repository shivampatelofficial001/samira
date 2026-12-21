export type RiskLevel = "low" | "medium" | "high" | "critical";

export type GuardianExecutionStatus =
  | "queued"
  | "executing"
  | "executed"
  | "failed"
  | "cancelled"
  | "rolled_back"
  | "approved_awaiting_connector";

export const OWNER_ONLY_ACTION_TYPES = new Set([
  "send_email",
  "create_github_issue",
]);

export const REVERSIBLE_ACTION_TYPES = new Set(["create_task"]);

export function classifyActionRisk(actionType: string): RiskLevel {
  const n = actionType.toLowerCase();
  if (
    n.includes("financial") ||
    n.includes("payment") ||
    n.includes("transfer") ||
    n.includes("invoice_pay")
  ) {
    return "critical";
  }
  if (
    n === "read_info" ||
    n === "create_task" ||
    n === "prepare_draft"
  ) {
    return "low";
  }
  if (
    n === "workflow_run" ||
    n === "update_task" ||
    n === "update_memory"
  ) {
    return "medium";
  }
  return "high";
}

export function isOwnerOnlyAction(actionType: string): boolean {
  return OWNER_ONLY_ACTION_TYPES.has(actionType);
}

export function isActionReversible(actionType: string): boolean {
  return REVERSIBLE_ACTION_TYPES.has(actionType);
}

export function canRollbackAction(params: {
  actionType: string;
  executionStatus: string;
  rollbackData?: Record<string, unknown> | null;
}): { allowed: boolean; status: 200 | 409 | 422; reason?: string } {
  if (params.executionStatus !== "executed") {
    return {
      allowed: false,
      status: 409,
      reason: "Only executed actions can be rolled back.",
    };
  }

  if (!isActionReversible(params.actionType)) {
    return {
      allowed: false,
      status: 422,
      reason: "This action type is not safely reversible.",
    };
  }

  const createdTaskId = params.rollbackData?.createdTaskId;
  if (
    params.actionType === "create_task" &&
    (typeof createdTaskId !== "string" || !createdTaskId)
  ) {
    return {
      allowed: false,
      status: 422,
      reason: "Rollback metadata is missing for this action.",
    };
  }

  return { allowed: true, status: 200 };
}
