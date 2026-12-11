export async function generateEmbedding(text: string): Promise<number[] | null> {
  const clean = text.trim().slice(0, 4000);
  if (!clean) return null;

  // Primary: Google Gemini text-embedding-004 (supports Gujarati, Hindi, English at 768-dim)
  const googleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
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
          return vec as number[];
        }
      }
    } catch (error) {
      console.error("[Embeddings] Gemini embedding error:", error);
    }
  }

  // Fallback: Cloudflare Workers AI (768-dim)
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
          return vec as number[];
        }
      }
    } catch (error) {
      console.error("[Embeddings] Cloudflare embedding error:", error);
    }
  }

  return null;
}
