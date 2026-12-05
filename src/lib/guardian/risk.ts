export type RiskLevel = "low" | "medium" | "high" | "critical";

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
