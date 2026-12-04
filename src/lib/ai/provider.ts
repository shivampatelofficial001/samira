import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";

export type AIProviderName = "cloudflare" | "google" | "groq" | "openai";

export interface ResolvedModel {
  provider: AIProviderName;
  modelId: string;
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

function buildCloudflare(): ResolvedModel {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!;
  const cf = createOpenAI({
    apiKey: process.env.CLOUDFLARE_API_TOKEN!,
    baseURL: `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`,
  });
  const modelId = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  return { provider: "cloudflare", modelId, model: cf.chat(modelId) };
}

function buildGoogle(): ResolvedModel {
  const google = createGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!,
  });
  const modelId = "gemini-2.5-flash";
  return { provider: "google", modelId, model: google(modelId) };
}

function buildGroq(): ResolvedModel {
  const groq = createOpenAI({
    apiKey: process.env.GROQ_API_KEY!,
    baseURL: "https://api.groq.com/openai/v1",
  });
  const modelId = "llama-3.3-70b-versatile";
  return { provider: "groq", modelId, model: groq.chat(modelId) };
}

function buildOpenAI(): ResolvedModel {
  const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY! });
  const modelId = "gpt-4o-mini";
  return { provider: "openai", modelId, model: openai.chat(modelId) };
}

export function resolveAIModel(requested?: AIProviderName): ResolvedModel {
  const envDefault = process.env.SAMIRA_DEFAULT_PROVIDER as
    | AIProviderName
    | undefined;
  const preferred: AIProviderName = requested ?? envDefault ?? "cloudflare";

  if (preferred === "cloudflare" && hasCloudflare()) return buildCloudflare();
  if (preferred === "google" && process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return buildGoogle();
  }
  if (preferred === "groq" && process.env.GROQ_API_KEY) return buildGroq();
  if (preferred === "openai" && process.env.OPENAI_API_KEY) return buildOpenAI();

  if (hasCloudflare()) return buildCloudflare();
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) return buildGoogle();
  if (process.env.GROQ_API_KEY) return buildGroq();
  if (process.env.OPENAI_API_KEY) return buildOpenAI();

  throw new Error(
    "No AI provider key configured. Add Cloudflare, Gemini, or Groq keys in .env.local."
  );
}
