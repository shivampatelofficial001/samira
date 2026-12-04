import { db } from "@/db";
import { agentExecutions } from "@/db/schema";
import { AGENT_REGISTRY, type AgentDefinition, type AgentId } from "./registry";

export interface OrchestrationPlan {
  agent: AgentDefinition;
  intent: string;
  workspaceType: "personal" | "business";
  status: "completed" | "blocked";
}

export function selectAgentForRequest(params: {
  prompt: string;
  workspaceType: "personal" | "business";
  requestedAgentId?: AgentId;
}): OrchestrationPlan {
  const lower = params.prompt.toLowerCase();

  if (params.requestedAgentId && AGENT_REGISTRY[params.requestedAgentId]) {
    const chosen = AGENT_REGISTRY[params.requestedAgentId];
    const allowed = chosen.allowedWorkspaces.includes(params.workspaceType);
    return {
      agent: chosen,
      intent: `manual:${chosen.id}`,
      workspaceType: params.workspaceType,
      status: allowed ? "completed" : "blocked",
    };
  }

  let bestAgent: AgentDefinition =
    params.workspaceType === "business"
      ? AGENT_REGISTRY.business_intelligence
      : AGENT_REGISTRY.personal_assistant;
  let bestScore = 0;

  for (const agent of Object.values(AGENT_REGISTRY)) {
    if (!agent.allowedWorkspaces.includes(params.workspaceType)) {
      continue;
    }
    let score = 0;
    for (const kw of agent.keywords) {
      if (lower.includes(kw)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestAgent = agent;
    }
  }

  return {
    agent: bestAgent,
    intent: bestScore > 0 ? `auto:${bestAgent.id}` : `default:${params.workspaceType}`,
    workspaceType: params.workspaceType,
    status: "completed",
  };
}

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
