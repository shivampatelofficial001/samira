import {
  selectAgentForRequest,
  type OrchestrationPlan,
} from "../agents/selector.ts";
import type { AgentId } from "@/lib/agents/registry";
import type { AIProviderName } from "@/lib/ai/provider";
import type { SamiraLanguage, SamiraWorkspace } from "@/lib/ai/prompts";

export type BrainModelTier = "fast" | "reasoning";

export interface BrainExecutionPlan {
  orchestration: OrchestrationPlan;
  tier: BrainModelTier;
  contextNeeds: {
    memory: boolean;
    knowledge: boolean;
    tasks: boolean;
    projects: boolean;
  };
  reason: string;
}

const SIMPLE_GREETINGS =
  /^(hi|hello|hey|namaste|kem cho|good morning|good evening|good afternoon|thanks|thank you|ok|okay|હાય|હેલો|નમસ્તે|કેમ છો|આભાર|ધન્યવાદ|नमस्ते|धन्यवाद|शुक्रिया)[!.\s?]*$/i;

const COMPLEX_SIGNALS =
  /(code|bug|debug|sql|typescript|react|next\.?js|api|architecture|analyze|compare|plan|strategy|milestone|proposal|report|workflow|security|audit|refactor|કોડ|બગ|રિપોર્ટ|પ્લાન|વિશ્લેષણ|સુરક્ષા|તુલના|कोड|रिपोर्ट|प्लान)/i;

export function classifyPromptTier(prompt: string): BrainModelTier {
  const trimmed = prompt.trim();
  if (!trimmed) return "fast";
  if (SIMPLE_GREETINGS.test(trimmed)) return "fast";
  if (trimmed.length > 140 || COMPLEX_SIGNALS.test(trimmed)) {
    return "reasoning";
  }
  if (trimmed.length < 45 && !trimmed.includes("?")) {
    return "fast";
  }
  return "reasoning";
}

export function planBrainExecution(params: {
  prompt: string;
  workspaceType: SamiraWorkspace;
  language: SamiraLanguage;
  requestedProvider?: AIProviderName;
  requestedAgentId?: AgentId;
}): BrainExecutionPlan {
  const orchestration = selectAgentForRequest({
    prompt: params.prompt,
    workspaceType: params.workspaceType,
    requestedAgentId: params.requestedAgentId,
  });

  const tier = classifyPromptTier(params.prompt);
  const isGreeting = SIMPLE_GREETINGS.test(params.prompt.trim());

  const contextNeeds = isGreeting
    ? {
        memory: false,
        knowledge: false,
        tasks: false,
        projects: false,
      }
    : {
        memory: true,
        knowledge:
          params.workspaceType === "business" ||
          tier === "reasoning",
        tasks: true,
        projects: params.workspaceType === "business",
      };

  const reason = isGreeting
    ? "fast_greeting_bypass"
    : tier === "fast"
    ? "fast_lightweight_query"
    : `reasoning_${orchestration.agent.id}`;

  return {
    orchestration,
    tier,
    contextNeeds,
    reason,
  };
}
