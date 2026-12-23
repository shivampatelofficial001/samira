export interface PageSpeedOpportunity {
  title: string;
  displayValue: string;
  savingsMs: number;
}

export interface PageSpeedReport {
  url: string;
  strategy: "mobile";
  scores: {
    performance: number | null;
    accessibility: number | null;
    bestPractices: number | null;
    seo: number | null;
  };
  vitals: {
    lcp: string;
    fcp: string;
    cls: string;
    tbt: string;
    speedIndex: string;
    ttfb: string;
  };
  opportunities: PageSpeedOpportunity[];
}

function toScore(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(value * 100)
    : null;
}

function getAuditDisplay(
  audits: Record<string, Record<string, unknown>>,
  id: string
): string {
  const val = audits[id]?.displayValue;
  return typeof val === "string" && val.trim() ? val.trim() : "N/A";
}

export async function fetchPageSpeedInsights(
  targetUrl: string
): Promise<PageSpeedReport> {
  const params = new URLSearchParams({
    url: targetUrl,
    strategy: "mobile",
  });
  params.append("category", "performance");
  params.append("category", "accessibility");
  params.append("category", "best-practices");
  params.append("category", "seo");

  const apiKey = process.env.PAGESPEED_API_KEY?.trim();
  if (apiKey) {
    params.set("key", apiKey);
  }

  const endpoint = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params.toString()}`;
  const res = await fetch(endpoint, {
    method: "GET",
    signal: AbortSignal.timeout(12_000),
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `PageSpeed API returned HTTP ${res.status}${errText ? ` (${errText.slice(0, 120)})` : ""}`
    );
  }

  const data = (await res.json()) as {
    lighthouseResult?: {
      categories?: Record<string, { score?: number }>;
      audits?: Record<string, Record<string, unknown>>;
    };
  };

  const categories = data.lighthouseResult?.categories ?? {};
  const audits = data.lighthouseResult?.audits ?? {};

  const opportunities: PageSpeedOpportunity[] = Object.values(audits)
    .filter((a) => {
      const details = a.details as { type?: string; overallSavingsMs?: number } | undefined;
      return (
        details?.type === "opportunity" &&
        typeof a.score === "number" &&
        a.score < 0.9 &&
        typeof a.title === "string"
      );
    })
    .map((a) => {
      const details = a.details as { overallSavingsMs?: number } | undefined;
      return {
        title: String(a.title),
        displayValue: typeof a.displayValue === "string" ? a.displayValue : "",
        savingsMs: Math.round(Number(details?.overallSavingsMs ?? 0)),
      };
    })
    .sort((a, b) => b.savingsMs - a.savingsMs)
    .slice(0, 5);

  return {
    url: targetUrl,
    strategy: "mobile",
    scores: {
      performance: toScore(categories.performance?.score),
      accessibility: toScore(categories.accessibility?.score),
      bestPractices: toScore(categories["best-practices"]?.score),
      seo: toScore(categories.seo?.score),
    },
    vitals: {
      lcp: getAuditDisplay(audits, "largest-contentful-paint"),
      fcp: getAuditDisplay(audits, "first-contentful-paint"),
      cls: getAuditDisplay(audits, "cumulative-layout-shift"),
      tbt: getAuditDisplay(audits, "total-blocking-time"),
      speedIndex: getAuditDisplay(audits, "speed-index"),
      ttfb: getAuditDisplay(audits, "server-response-time"),
    },
    opportunities,
  };
}

export function formatPageSpeedForPrompt(report: PageSpeedReport): string {
  const fmt = (n: number | null) => (n === null ? "N/A" : `${n}/100`);
  const oppLines =
    report.opportunities.length > 0
      ? report.opportunities
          .map(
            (o) =>
              `- ${o.title}${o.displayValue ? ` (${o.displayValue})` : ""}${o.savingsMs > 0 ? ` — est. savings ~${o.savingsMs} ms` : ""}`
          )
          .join("\n")
      : "- No major Lighthouse optimization opportunities flagged.";

  return [
    "\n\n## Google PageSpeed Insights / Lighthouse Report (Mobile, Verified API)",
    `Scores: Performance=${fmt(report.scores.performance)}, Accessibility=${fmt(report.scores.accessibility)}, Best Practices=${fmt(report.scores.bestPractices)}, SEO=${fmt(report.scores.seo)}`,
    `Core Web Vitals: LCP=${report.vitals.lcp} | FCP=${report.vitals.fcp} | CLS=${report.vitals.cls} | TBT=${report.vitals.tbt} | Speed Index=${report.vitals.speedIndex} | TTFB=${report.vitals.ttfb}`,
    "Top Optimization Opportunities:",
    oppLines,
  ].join("\n");
}
