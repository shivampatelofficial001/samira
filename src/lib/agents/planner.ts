import {
  AGENT_REGISTRY,
  type AgentDefinition,
  type AgentId,
} from "./registry.ts";

export type SubtaskExecutionMode = "single" | "parallel" | "sequential";

export interface DelegatedSubtask {
  id: string;
  agentId: AgentId;
  agentName: string;
  objective: string;
  permissions: string[];
  executionGroup: number;
  status: "pending" | "blocked";
  blockedReason?: string;
}

export interface MultiAgentPlan {
  workspaceType: "personal" | "business";
  primaryAgentId: AgentId;
  executionMode: SubtaskExecutionMode;
  subtasks: DelegatedSubtask[];
  requiresSynthesis: boolean;
  hasBlockedSubtask: boolean;
}

const SEQUENTIAL_GATE_AGENTS = new Set<AgentId>([
  "security_verification",
  "automation",
]);

function buildSubtaskObjective(agent: AgentDefinition, prompt: string): string {
  const snippet = prompt.trim().slice(0, 140);
  return `${agent.responsibility} Request: "${snippet}"`;
}

export function decomposeRequestIntoSubtasks(params: {
  prompt: string;
  workspaceType: "personal" | "business";
  requestedAgentIds?: AgentId[];
  maxAgents?: number;
}): MultiAgentPlan {
  const maxAgents = Math.min(4, Math.max(1, params.maxAgents ?? 3));
  const lower = params.prompt.toLowerCase();

  let selectedEntries: Array<{ agent: AgentDefinition; blocked: boolean }> = [];

  if (params.requestedAgentIds && params.requestedAgentIds.length > 0) {
    const seen = new Set<AgentId>();
    for (const id of params.requestedAgentIds) {
      if (seen.has(id) || !AGENT_REGISTRY[id]) continue;
      seen.add(id);
      const agent = AGENT_REGISTRY[id];
      const allowed = agent.allowedWorkspaces.includes(params.workspaceType);
      selectedEntries.push({ agent, blocked: !allowed });
      if (selectedEntries.length >= maxAgents) break;
    }
  } else {
    const scored: Array<{ agent: AgentDefinition; score: number }> = [];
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
      if (score > 0) {
        scored.push({ agent, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    selectedEntries = scored.slice(0, maxAgents).map((item) => ({
      agent: item.agent,
      blocked: false,
    }));
  }

  if (selectedEntries.length === 0) {
    const fallback =
      params.workspaceType === "business"
        ? AGENT_REGISTRY.business_intelligence
        : AGENT_REGISTRY.personal_assistant;
    selectedEntries = [{ agent: fallback, blocked: false }];
  }

  const hasGateAgent =
    selectedEntries.length > 1 &&
    selectedEntries.some(
      (entry) => !entry.blocked && SEQUENTIAL_GATE_AGENTS.has(entry.agent.id)
    );
  const hasNonGateAgent = selectedEntries.some(
    (entry) => !entry.blocked && !SEQUENTIAL_GATE_AGENTS.has(entry.agent.id)
  );
  const useSequential = hasGateAgent && hasNonGateAgent;

  const subtasks: DelegatedSubtask[] = selectedEntries.map((entry, idx) => {
    const isGate = SEQUENTIAL_GATE_AGENTS.has(entry.agent.id);
    const executionGroup = useSequential && isGate ? 1 : 0;
    return {
      id: `subtask_${idx + 1}_${entry.agent.id}`,
      agentId: entry.agent.id,
      agentName: entry.agent.name,
      objective: buildSubtaskObjective(entry.agent, params.prompt),
      permissions: [...entry.agent.permissions],
      executionGroup,
      status: entry.blocked ? "blocked" : "pending",
      ...(entry.blocked
        ? {
            blockedReason: `${entry.agent.name} is not permitted in ${params.workspaceType} workspace.`,
          }
        : {}),
    };
  });

  const executionMode: SubtaskExecutionMode =
    subtasks.length <= 1
      ? "single"
      : useSequential
      ? "sequential"
      : "parallel";

  const firstAllowed = subtasks.find((t) => t.status !== "blocked");

  return {
    workspaceType: params.workspaceType,
    primaryAgentId: firstAllowed ? firstAllowed.agentId : subtasks[0].agentId,
    executionMode,
    subtasks,
    requiresSynthesis: subtasks.length > 1,
    hasBlockedSubtask: subtasks.some((t) => t.status === "blocked"),
  };
}
