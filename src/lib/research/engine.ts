export type ResearchConfidenceLevel =
  | "high"
  | "moderate"
  | "low"
  | "insufficient";

export interface ResearchDocInput {
  title: string;
  category: string;
  content: string;
  url?: string;
  similarity?: number;
}

export interface ResearchSource {
  id: string;
  title: string;
  category: string;
  url?: string;
  similarity?: number;
  excerpt: string;
  verified: boolean;
}

export interface ResearchBrief {
  query: string;
  confidence: ResearchConfidenceLevel;
  sources: ResearchSource[];
  citationMap: string[];
  uncertainties: string[];
  verifiedFactsPrompt: string;
}

export function evaluateSourceConfidence(
  sources: ResearchSource[]
): ResearchConfidenceLevel {
  if (sources.length === 0) return "insufficient";

  const highScoreCount = sources.filter(
    (s) => s.verified && (s.similarity === undefined || s.similarity >= 0.72)
  ).length;
  const moderateCount = sources.filter(
    (s) => s.verified && (s.similarity === undefined || s.similarity >= 0.55)
  ).length;

  if (highScoreCount >= 1 && sources.length >= 1) {
    return sources.some((s) => (s.similarity ?? 1) >= 0.72)
      ? "high"
      : "moderate";
  }
  if (moderateCount >= 1) return "moderate";
  return "low";
}

export function buildCitationMap(sources: ResearchSource[]): string[] {
  return sources.map((s) => {
    const scoreText =
      s.similarity !== undefined ? `, match ${s.similarity.toFixed(2)}` : "";
    const urlText = s.url ? ` — ${s.url}` : "";
    return `[${s.id}] ${s.title} (${s.category}${scoreText})${urlText}`;
  });
}

export function buildResearchBrief(params: {
  query: string;
  docs: ResearchDocInput[];
  maxSources?: number;
}): ResearchBrief {
  const maxSources = Math.min(8, Math.max(1, params.maxSources ?? 5));
  const sources: ResearchSource[] = params.docs
    .slice(0, maxSources)
    .map((doc, idx) => ({
      id: `S${idx + 1}`,
      title: doc.title.trim(),
      category: doc.category,
      ...(doc.url ? { url: doc.url.trim() } : {}),
      ...(doc.similarity !== undefined ? { similarity: doc.similarity } : {}),
      excerpt: doc.content.trim().replace(/\s+/g, " ").slice(0, 260),
      verified: true,
    }));

  const confidence = evaluateSourceConfidence(sources);
  const citationMap = buildCitationMap(sources);
  const uncertainties: string[] = [];

  if (sources.length === 0) {
    uncertainties.push(
      "No matching verified workspace knowledge notes were found for this query."
    );
  } else if (confidence === "low") {
    uncertainties.push(
      "Retrieved knowledge notes have low semantic match; treat conclusions as tentative."
    );
  }

  const hasWebSource = sources.some((s) => Boolean(s.url));
  if (!hasWebSource) {
    uncertainties.push(
      "No live external web citations are attached; avoid citing external URLs or unverified statistics."
    );
  }

  const sourceBlock =
    sources.length > 0
      ? "Verified Workspace Sources:\n" +
        sources
          .map((s) => `- [${s.id}] ${s.title} (${s.category}): ${s.excerpt}`)
          .join("\n")
      : "Verified Workspace Sources: None matched.";

  const uncertaintyBlock =
    uncertainties.length > 0
      ? "\nUncertainties:\n" + uncertainties.map((u) => `- ${u}`).join("\n")
      : "";

  const verifiedFactsPrompt =
    `\n\nResearch Grounding (Confidence: ${confidence}):\n` +
    sourceBlock +
    uncertaintyBlock +
    "\nCite matching sources inline as [S1], [S2], etc. Clearly separate verified facts from assumptions, and never fabricate sources or links.";

  return {
    query: params.query.trim(),
    confidence,
    sources,
    citationMap,
    uncertainties,
    verifiedFactsPrompt,
  };
}
