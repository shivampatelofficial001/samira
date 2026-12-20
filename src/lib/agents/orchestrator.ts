import { db } from "@/db";
import type { AgentDefinition } from "./registry";
import { agentExecutions } from "@/db/schema";
import {
  selectAgentForRequest,
  type OrchestrationPlan,
} from "./selector.ts";

import {
  decomposeRequestIntoSubtasks,
  type DelegatedSubtask,
  type MultiAgentPlan,
} from "./planner.ts";
import {
  executeDelegatedPlan,
  type DelegatedExecutionReport,
  type SubtaskExecutionResult,
} from "./executor.ts";

export {
  selectAgentForRequest,
  decomposeRequestIntoSubtasks,
  executeDelegatedPlan,
  type OrchestrationPlan,
  type DelegatedSubtask,
  type MultiAgentPlan,
  type DelegatedExecutionReport,
  type SubtaskExecutionResult,
};

export async function recordAgentExecution(input: {
  userId: string;
  conversationId?: string;
  workspaceType: "personal" | "business";
  agent: AgentDefinition;
  intent: string;
  status: "completed" | "blocked" | "error";
  durationMs: number;
}): Promise<void> {
  try {
    await db.insert(agentExecutions).values({
      userId: input.userId,
      conversationId: input.conversationId ?? null,
      workspaceType: input.workspaceType,
      agentId: input.agent.id,
      agentName: input.agent.name,
      intent: input.intent,
      permissionsUsed: input.agent.permissions,
      status: input.status,
      durationMs: input.durationMs,
    });
  } catch (error) {
    console.error("[Orchestrator] Failed to log agent execution:", error);
  }
}
