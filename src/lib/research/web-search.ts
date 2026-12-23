export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface WebSearchResponse {
  query: string;
  provider: "tavily" | "duckduckgo";
  results: WebSearchResult[];
}

export function shouldRunWebSearch(prompt: string): boolean {
  return /\b(search|find online|latest|current|today|news|price|pricing|compare|vs\.?|versus|best|top \d+|review|reviews|2025|2026|2027|release|version|update|how to)\b/i.test(
    prompt
  );
}

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

function cleanText(input: string): string {
  return decodeEntities(input.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function normalizeHttpUrl(raw: string): string | null {
  try {
    const trimmed = raw.trim();
    if (trimmed.includes("uddg=")) {
      const u = new URL(trimmed, "https://html.duckduckgo.com");
      const uddg = u.searchParams.get("uddg");
      if (uddg) {
        const parsed = new URL(decodeURIComponent(uddg));
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
          return parsed.toString();
        }
      }
    }
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

async function searchWithTavily(query: string, apiKey: string): Promise<WebSearchResponse> {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: apiKey,
      query: query.slice(0, 300),
      search_depth: "basic",
      max_results: 5,
    }),
  });

  if (!res.ok) {
    throw new Error(`Tavily HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string }>;
  };

  const results: WebSearchResult[] = (data.results ?? [])
    .map((item) => {
      const url = item.url ? normalizeHttpUrl(item.url) : null;
      if (!url) return null;
      return {
        title: cleanText(item.title ?? url).slice(0, 140),
        url,
        snippet: cleanText(item.content ?? "").slice(0, 320),
      };
    })
    .filter((x): x is WebSearchResult => Boolean(x))
    .slice(0, 5);

  return { query, provider: "tavily", results };
}

async function searchWithDuckDuckGo(query: string): Promise<WebSearchResponse> {
  const body = new URLSearchParams({ q: query.slice(0, 220) });
  const res = await fetch("https://html.duckduckgo.com/html/", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "SamiraBot/1.0 (+https://samira-app.vercel.app)",
    },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error(`DuckDuckGo HTTP ${res.status}`);
  }

  const html = await res.text();
  const linkMatches = [
    ...html.matchAll(/<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi),
  ];
  const snippetMatches = [
    ...html.matchAll(/<a[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/gi),
  ];

  const results: WebSearchResult[] = [];
  for (let i = 0; i < linkMatches.length && results.length < 5; i++) {
    const url = normalizeHttpUrl(decodeEntities(linkMatches[i][1]));
    if (!url) continue;
    const title = cleanText(linkMatches[i][2]).slice(0, 140);
    const snippet = snippetMatches[i] ? cleanText(snippetMatches[i][1]).slice(0, 300) : "";
    results.push({ title: title || url, url, snippet });
  }

  return { query, provider: "duckduckgo", results };
}

export async function runLiveWebSearch(query: string): Promise<WebSearchResponse> {
  const cleanedQuery = query.trim().slice(0, 300);
  if (!cleanedQuery) {
    return { query: "", provider: "duckduckgo", results: [] };
  }

  const tavilyKey = process.env.TAVILY_API_KEY?.trim();
  if (tavilyKey) {
    try {
      return await searchWithTavily(cleanedQuery, tavilyKey);
    } catch {
      // Fall through to DuckDuckGo
    }
  }

  return searchWithDuckDuckGo(cleanedQuery);
}

export function formatWebSearchForPrompt(search: WebSearchResponse): string {
  if (search.results.length === 0) {
    return `\n\n## Live Web Search (${search.provider})\nNo live search results were returned for "${search.query}". Do not invent URLs or current facts.`;
  }

  const lines = search.results.map(
    (r, idx) => `[W${idx + 1}] ${r.title}\nURL: ${r.url}\nSnippet: ${r.snippet || "No snippet"}`
  );

  return [
    `\n\n## Live Web Search Results (${search.provider}, Verified Live Fetch)`,
    `Query: ${search.query}`,
    lines.join("\n\n"),
    "Instructions: Ground factual/current claims in these search results and cite them as [W1], [W2] with their exact URLs. Never fabricate links or facts not present above.",
  ].join("\n");
}
