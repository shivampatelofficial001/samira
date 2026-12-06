import { AGENT_REGISTRY, type AgentDefinition, type AgentId } from "./registry.ts";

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

