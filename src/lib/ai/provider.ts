import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { globalProviderHealth } from "./provider-health";

export type AIProviderName = "cloudflare" | "google" | "groq" | "openai";
export type ModelTier = "fast" | "reasoning";

export interface ResolvedModel {
  provider: AIProviderName;
  modelId: string;
  tier: ModelTier;
  fallbackUsed: boolean;
  requestedProvider: AIProviderName;
  model:
    | ReturnType<ReturnType<typeof createGoogleGenerativeAI>>
    | ReturnType<ReturnType<typeof createOpenAI>["chat"]>;
}

function hasCloudflare(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN
  );
}

export function getAvailableProviders(): AIProviderName[] {
  const available: AIProviderName[] = [];
  if (hasCloudflare()) available.push("cloudflare");
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) available.push("google");
  if (process.env.GROQ_API_KEY) available.push("groq");
  if (process.env.OPENAI_API_KEY) available.push("openai");
  return available;
}

export function getHealthyProviders(): AIProviderName[] {
  const available = getAvailableProviders();
  const healthy = available.filter((p) => globalProviderHealth.isHealthy(p));
  return healthy.length > 0 ? healthy : available;
}

function buildCloudflare(
  requestedProvider: AIProviderName,
  fallbackUsed: boolean,
  tier: ModelTier = "reasoning"
): ResolvedModel {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!;
  const cf = createOpenAI({
    apiKey: process.env.CLOUDFLARE_API_TOKEN!,
    baseURL: `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`,
  });
  const modelId =
    tier === "fast"
      ? "@cf/meta/llama-3.1-8b-instruct-fast"
      : "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  return {
    provider: "cloudflare",
    modelId,
    tier,
    fallbackUsed,
    requestedProvider,
    model: cf.chat(modelId),
  };
}

function buildGoogle(
  requestedProvider: AIProviderName,
  fallbackUsed: boolean,
  tier: ModelTier = "reasoning"
): ResolvedModel {
  const google = createGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!,
  });
  const modelId = process.env.GEMINI_MODEL_ID?.trim() || "gemini-3.5-flash-lite";
  return {
    provider: "google",
    modelId,
    tier,
    fallbackUsed,
    requestedProvider,
    model: google(modelId),
  };
}

function buildGroq(
  requestedProvider: AIProviderName,
  fallbackUsed: boolean,
  tier: ModelTier = "reasoning"
): ResolvedModel {
  const groq = createOpenAI({
    apiKey: process.env.GROQ_API_KEY!,
    baseURL: "https://api.groq.com/openai/v1",
  });
  const modelId =
    tier === "fast"
      ? process.env.GROQ_FAST_MODEL_ID?.trim() || "openai/gpt-oss-20b"
      : process.env.GROQ_REASONING_MODEL_ID?.trim() || "openai/gpt-oss-120b";
  return {
    provider: "groq",
    modelId,
    tier,
    fallbackUsed,
    requestedProvider,
    model: groq.chat(modelId),
  };
}

function buildOpenAI(
  requestedProvider: AIProviderName,
  fallbackUsed: boolean,
  tier: ModelTier = "reasoning"
): ResolvedModel {
  const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY! });
  const modelId = "gpt-4o-mini";
  return {
    provider: "openai",
    modelId,
    tier,
    fallbackUsed,
    requestedProvider,
    model: openai.chat(modelId),
  };
}

export function resolveAIModel(
  requested?: AIProviderName,
  tier: ModelTier = "reasoning"
): ResolvedModel {
  const envDefault = process.env.SAMIRA_DEFAULT_PROVIDER as
    | AIProviderName
    | undefined;
  const preferred: AIProviderName = requested ?? envDefault ?? "google";

  const builders: Record<AIProviderName, (req: AIProviderName, fb: boolean, t: ModelTier) => ResolvedModel> = {
    cloudflare: buildCloudflare,
    google: buildGoogle,
    groq: buildGroq,
    openai: buildOpenAI,
  };

  const available = getAvailableProviders();
  if (available.includes(preferred) && globalProviderHealth.isHealthy(preferred)) {
    return builders[preferred](preferred, false, tier);
  }

  const healthyFallback = available.find(
    (p) => p !== preferred && globalProviderHealth.isHealthy(p)
  );
  if (healthyFallback) {
    return builders[healthyFallback](preferred, true, tier);
  }

  if (available.includes(preferred)) {
    return builders[preferred](preferred, false, tier);
  }
  if (available.length > 0) {
    return builders[available[0]](preferred, true, tier);
  }

  throw new Error(
    "No AI provider key configured. Add Cloudflare, Gemini, or Groq keys in .env.local."
  );
}
