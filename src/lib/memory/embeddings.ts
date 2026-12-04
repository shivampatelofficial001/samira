export async function generateEmbedding(text: string): Promise<number[] | null> {
  const clean = text.trim().slice(0, 4000);
  if (!clean) return null;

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
