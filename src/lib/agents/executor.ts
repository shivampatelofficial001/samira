import type { DelegatedSubtask, MultiAgentPlan } from "./planner.ts";
import type { AgentId } from "./registry.ts";

export type SubtaskRuntimeStatus = "completed" | "blocked" | "error";
export type DelegatedOverallStatus = "completed" | "partial" | "failed";

export interface SubtaskExecutionResult {
  id: string;
  agentId: AgentId;
  agentName: string;
  executionGroup: number;
  status: SubtaskRuntimeStatus;
  output?: string;
  error?: string;
  durationMs: number;
}

export interface DelegatedExecutionReport {
  overallStatus: DelegatedOverallStatus;
  verifiedAllCompleted: boolean;
  completedCount: number;
  blockedCount: number;
  errorCount: number;
  results: SubtaskExecutionResult[];
  synthesizedSummary: string;
}

export type SubtaskHandler = (
  subtask: DelegatedSubtask
) => Promise<{ output: string }>;

export async function executeDelegatedPlan(params: {
  plan: MultiAgentPlan;
  handlers: Partial<Record<AgentId, SubtaskHandler>>;
}): Promise<DelegatedExecutionReport> {
  const { plan, handlers } = params;
  const groups = new Map<number, DelegatedSubtask[]>();

  for (const subtask of plan.subtasks) {
    const existing = groups.get(subtask.executionGroup) ?? [];
    existing.push(subtask);
    groups.set(subtask.executionGroup, existing);
  }

  const orderedGroupIds = Array.from(groups.keys()).sort((a, b) => a - b);
  const results: SubtaskExecutionResult[] = [];

  for (const groupId of orderedGroupIds) {
    const batch = groups.get(groupId) ?? [];
    const batchResults = await Promise.all(
      batch.map(async (subtask): Promise<SubtaskExecutionResult> => {
        const startedAt = Date.now();

        if (subtask.status === "blocked") {
          return {
            id: subtask.id,
            agentId: subtask.agentId,
            agentName: subtask.agentName,
            executionGroup: subtask.executionGroup,
            status: "blocked",
            error: subtask.blockedReason ?? "Blocked by workspace policy.",
            durationMs: Date.now() - startedAt,
          };
        }

        const handler = handlers[subtask.agentId];
        if (!handler) {
          return {
            id: subtask.id,
            agentId: subtask.agentId,
            agentName: subtask.agentName,
            executionGroup: subtask.executionGroup,
            status: "error",
            error: `No execution handler registered for ${subtask.agentId}.`,
            durationMs: Date.now() - startedAt,
          };
        }

        try {
          const outcome = await handler(subtask);
          return {
            id: subtask.id,
            agentId: subtask.agentId,
            agentName: subtask.agentName,
            executionGroup: subtask.executionGroup,
            status: "completed",
            output: outcome.output,
            durationMs: Date.now() - startedAt,
          };
        } catch (err) {
          return {
            id: subtask.id,
            agentId: subtask.agentId,
            agentName: subtask.agentName,
            executionGroup: subtask.executionGroup,
            status: "error",
            error: err instanceof Error ? err.message : "Subtask execution failed.",
            durationMs: Date.now() - startedAt,
          };
        }
      })
    );
    results.push(...batchResults);
  }

  const completedCount = results.filter((r) => r.status === "completed").length;
  const blockedCount = results.filter((r) => r.status === "blocked").length;
  const errorCount = results.filter((r) => r.status === "error").length;

  const verifiedAllCompleted =
    results.length > 0 &&
    completedCount === results.length &&
    blockedCount === 0 &&
    errorCount === 0;

  const overallStatus: DelegatedOverallStatus = verifiedAllCompleted
    ? "completed"
    : completedCount > 0
    ? "partial"
    : "failed";

  const synthesizedSummary = results
    .map((r) => {
      if (r.status === "completed") {
        return `[completed] ${r.agentName}: ${r.output ?? ""}`.trim();
      }
      if (r.status === "blocked") {
        return `[blocked] ${r.agentName}: ${r.error ?? "Not permitted."}`;
      }
      return `[error] ${r.agentName}: ${r.error ?? "Execution failed."}`;
    })
    .join("\n");

  return {
    overallStatus,
    verifiedAllCompleted,
    completedCount,
    blockedCount,
    errorCount,
    results,
    synthesizedSummary,
  };
}
