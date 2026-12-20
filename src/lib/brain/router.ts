import {
  selectAgentForRequest,
  type OrchestrationPlan,
} from "../agents/selector.ts";
import type { AgentId } from "@/lib/agents/registry";
import type { AIProviderName } from "@/lib/ai/provider";
import type { SamiraLanguage, SamiraWorkspace } from "@/lib/ai/prompts";

export type BrainModelTier = "fast" | "reasoning";
export type BrainIntentType = "question" | "research" | "conversation" | "action";

export interface BrainExecutionPlan {
  orchestration: OrchestrationPlan;
  intentType: BrainIntentType;
  tier: BrainModelTier;
  contextNeeds: {
    memory: boolean;
    knowledge: boolean;
    tasks: boolean;
    projects: boolean;
  };
  executionSteps: string[];
  requiresVerification: boolean;
  requiresApprovalCheck: boolean;
  recommendedProvider?: AIProviderName;
  reason: string;
}

const SIMPLE_GREETINGS =
  /^(hi|hello|hey|namaste|kem cho|good morning|good evening|good afternoon|thanks|thank you|ok|okay|હાય|હેલો|નમસ્તે|કેમ છો|આભાર|ધન્યવાદ|नमस्ते|धन्यवाद|शुक्रिया)[!.\s?]*$/i;

const ACTION_SIGNALS =
  /(send\s+email|email\s+to|create\s+(a\s+)?task|add\s+(a\s+)?task|create\s+(a\s+)?github\s+issue|open\s+issue|run\s+workflow|execute|deploy|delete|remove|schedule|remind\s+me|update\s+task|mark\s+complete|ઇમેઇલ\s*મોકલ|મેઇલ\s*મોકલ|ટાસ્ક\s*બનાવ|ટાસ્ક\s*ઉમેર|રિમાઇન્ડર|ડિપ્લોય|ડિલીટ|ईमेल\s*भेज|टास्क\s*बना|रिमाइंडर|डिप्लॉय)/i;

const RESEARCH_SIGNALS =
  /(research|analyze|analyse|compare|comparison|deep\s+dive|audit|investigate|benchmark|architecture|strategy|roadmap|proposal|report|review\s+code|debug|security\s+review|રિસર્ચ|વિશ્લેષણ|તુલના|રિપોર્ટ|તપાસ|સુરક્ષા|આર્કિટેક્ચર|પ્લાન|रिसर्च|विश्लेषण|तुलना|रिपोर्ट|ऑडिट)/i;

const QUESTION_SIGNALS =
  /(\?|^(what|why|how|when|where|who|which|can|could|should|is|are|do|does|explain|tell\s+me|શું|કેમ|કેવી\s+રીતે|ક્યાં|ક્યારે|કોણ|સમજાવો|क्या|क्यों|कैसे|कब|कहाँ|कौन)\b)/i;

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

export function classifyBrainIntent(prompt: string): BrainIntentType {
  const trimmed = prompt.trim();
  if (!trimmed || SIMPLE_GREETINGS.test(trimmed)) {
    return "conversation";
  }
  if (ACTION_SIGNALS.test(trimmed)) {
    return "action";
  }
  if (RESEARCH_SIGNALS.test(trimmed)) {
    return "research";
  }
  if (QUESTION_SIGNALS.test(trimmed)) {
    return "question";
  }
  return "conversation";
}

export function selectOptimalProvider(params: {
  intentType: BrainIntentType;
  tier: BrainModelTier;
  availableProviders?: AIProviderName[];
  requestedProvider?: AIProviderName;
}): AIProviderName | undefined {
  const available = params.availableProviders ?? [];
  if (available.length === 0) {
    return params.requestedProvider;
  }

  if (
    params.requestedProvider &&
    available.includes(params.requestedProvider)
  ) {
    return params.requestedProvider;
  }

  let preferenceOrder: AIProviderName[];
  if (params.intentType === "research" || params.tier === "reasoning") {
    preferenceOrder = ["google", "groq", "cloudflare", "openai"];
  } else if (params.intentType === "action") {
    preferenceOrder = ["google", "openai", "groq", "cloudflare"];
  } else {
    preferenceOrder = ["cloudflare", "groq", "google", "openai"];
  }

  return preferenceOrder.find((p) => available.includes(p)) ?? available[0];
}

function buildExecutionSteps(
  intentType: BrainIntentType,
  tier: BrainModelTier
): string[] {
  if (intentType === "action") {
    return [
      "Identify requested real-world action and target parameters",
      "Check permissions and Action Guardian approval requirement",
      "Present plan or execute only through verified tool connector",
      "Verify outcome before reporting completion",
    ];
  }
  if (intentType === "research") {
    return [
      "Gather relevant workspace context and knowledge notes",
      "Analyze trade-offs, evidence, and uncertainty",
      "Synthesize structured answer separating facts from assumptions",
    ];
  }
  if (intentType === "question") {
    return tier === "reasoning"
      ? ["Retrieve relevant context", "Reason carefully and verify answer"]
      : ["Answer directly and concisely"];
  }
  return ["Respond naturally with active conversation context"];
}

export function planBrainExecution(params: {
  prompt: string;
  workspaceType: SamiraWorkspace;
  language: SamiraLanguage;
  requestedProvider?: AIProviderName;
  availableProviders?: AIProviderName[];
  requestedAgentId?: AgentId;
}): BrainExecutionPlan {
  const orchestration = selectAgentForRequest({
    prompt: params.prompt,
    workspaceType: params.workspaceType,
    requestedAgentId: params.requestedAgentId,
  });

  const intentType = classifyBrainIntent(params.prompt);
  const baseTier = classifyPromptTier(params.prompt);
  const tier: BrainModelTier =
    intentType === "research" || intentType === "action"
      ? "reasoning"
      : baseTier;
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
          intentType === "research" ||
          tier === "reasoning",
        tasks: true,
        projects:
          params.workspaceType === "business" || intentType === "research",
      };

  const requiresVerification =
    intentType === "research" || intentType === "action";
  const requiresApprovalCheck = intentType === "action";
  const recommendedProvider = selectOptimalProvider({
    intentType,
    tier,
    availableProviders: params.availableProviders,
    requestedProvider: params.requestedProvider,
  });

  const reason = isGreeting
    ? "fast_greeting_bypass"
    : intentType === "action"
    ? `action_${orchestration.agent.id}`
    : intentType === "research"
    ? `research_${orchestration.agent.id}`
    : tier === "fast"
    ? "fast_lightweight_query"
    : `reasoning_${orchestration.agent.id}`;

  return {
    orchestration,
    intentType,
    tier,
    contextNeeds,
    executionSteps: buildExecutionSteps(intentType, tier),
    requiresVerification,
    requiresApprovalCheck,
    recommendedProvider,
    reason,
  };
}
