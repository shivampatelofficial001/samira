export type EmbeddingProviderName = "google" | "cloudflare";

export interface EmbeddingResult {
  vector: number[];
  provider: EmbeddingProviderName;
  model: string;
}

export function shouldAllowEmbeddingFallback(params: {
  hasGoogleKey: boolean;
  allowCrossProviderFallback: boolean;
}): boolean {
  if (!params.hasGoogleKey) return true;
  return params.allowCrossProviderFallback;
}

export async function generateEmbeddingWithMeta(
  text: string
): Promise<EmbeddingResult | null> {
  const clean = text.trim().slice(0, 4000);
  if (!clean) return null;

  const googleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const hasGoogleKey = Boolean(googleKey);
  const allowCrossProviderFallback =
    process.env.SAMIRA_ALLOW_EMBEDDING_FALLBACK === "true";

  // Primary: Google Gemini text-embedding-004 (supports Gujarati, Hindi, English at 768-dim)
  if (googleKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${encodeURIComponent(googleKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(3500),
          body: JSON.stringify({
            model: "models/text-embedding-004",
            content: { parts: [{ text: clean }] },
            outputDimensionality: 768,
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const vec = json?.embedding?.values;
        if (Array.isArray(vec) && vec.length === 768) {
          return {
            vector: vec as number[],
            provider: "google",
            model: "text-embedding-004",
          };
        }
      }
    } catch (error) {
      console.error("[Embeddings] Gemini embedding error:", error);
    }
  }

  // Prevent silently mixing incompatible 768-dim vector spaces when Gemini is primary
  if (
    !shouldAllowEmbeddingFallback({
      hasGoogleKey,
      allowCrossProviderFallback,
    })
  ) {
    console.warn(
      "[Embeddings] Skipping Cloudflare fallback to preserve Gemini vector space consistency."
    );
    return null;
  }

  // Fallback (or sole provider when no Gemini key is set): Cloudflare Workers AI (768-dim)
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const cfToken = process.env.CLOUDFLARE_API_TOKEN;
  if (cfAccountId && cfToken) {
    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/run/@cf/baai/bge-base-en-v1.5`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfToken}`,
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(3000),
          body: JSON.stringify({ text: [clean] }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const vec = json?.result?.data?.[0];
        if (Array.isArray(vec) && vec.length === 768) {
          return {
            vector: vec as number[],
            provider: "cloudflare",
            model: "@cf/baai/bge-base-en-v1.5",
          };
        }
      }
    } catch (error) {
      console.error("[Embeddings] Cloudflare embedding error:", error);
    }
  }

  return null;
}

export async function generateEmbedding(text: string): Promise<number[] | null> {
  const result = await generateEmbeddingWithMeta(text);
  return result ? result.vector : null;
}
