import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";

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
  const modelId = "gemini-2.5-flash";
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
    tier === "fast" ? "llama-3.1-8b-instant" : "llama-3.3-70b-versatile";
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
  const preferred: AIProviderName = requested ?? envDefault ?? "cloudflare";

  if (preferred === "cloudflare" && hasCloudflare()) {
    return buildCloudflare(preferred, false, tier);
  }
  if (preferred === "google" && process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return buildGoogle(preferred, false, tier);
  }
  if (preferred === "groq" && process.env.GROQ_API_KEY) {
    return buildGroq(preferred, false, tier);
  }
  if (preferred === "openai" && process.env.OPENAI_API_KEY) {
    return buildOpenAI(preferred, false, tier);
  }

  // Fallback to first available provider with explicit fallbackUsed = true
  if (hasCloudflare()) return buildCloudflare(preferred, true, tier);
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return buildGoogle(preferred, true, tier);
  }
  if (process.env.GROQ_API_KEY) return buildGroq(preferred, true, tier);
  if (process.env.OPENAI_API_KEY) return buildOpenAI(preferred, true, tier);

  throw new Error(
    "No AI provider key configured. Add Cloudflare, Gemini, or Groq keys in .env.local."
  );
}
