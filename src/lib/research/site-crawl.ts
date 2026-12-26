import { assertSafePublicUrl, readResponseTextLimited } from "./safe-fetch";
import { isSafePublicUrl } from "./website-scan";

export interface CrawledPageSummary {
  url: string;
  status: number | null;
  responseTimeMs: number;
  title: string | null;
  hasMetaDescription: boolean;
  h1Count: number;
  imagesMissingAlt: number;
  error?: string;
}

export interface SiteCrawlReport {
  rootUrl: string;
  sitemapFound: boolean;
  discoveredUrlsCount: number;
  pages: CrawledPageSummary[];
  duplicateTitles: string[];
  brokenPages: string[];
  missingTitlePages: string[];
  missingDescriptionPages: string[];
}

export function shouldRunSiteCrawl(prompt: string): boolean {
  return /\b(crawl|sitemap|full\s*site|entire\s*site|all\s*pages|multi[\s-]?page|site[\s-]?wide|internal\s*pages|deep\s*scan|complete\s*audit)\b/i.test(
    prompt
  );
}

function decodeHtml(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

async function discoverUrls(rootUrl: URL, maxPages: number): Promise<{ urls: string[]; sitemapFound: boolean }> {
  const seen = new Set<string>([rootUrl.toString()]);
  const urls: string[] = [rootUrl.toString()];
  let sitemapFound = false;

  // 1. Try /sitemap.xml
  try {
    const sitemapUrl = new URL("/sitemap.xml", rootUrl.origin);
    await assertSafePublicUrl(sitemapUrl.toString());
    const smRes = await fetch(sitemapUrl.toString(), {
      redirect: "manual",
      method: "GET",
      signal: AbortSignal.timeout(4000),
      headers: { "User-Agent": "SamiraBot/1.0 (+https://samira-app.vercel.app)" },
    });
    if (smRes.ok) {
      const xml = await readResponseTextLimited(smRes, 200_000);
      const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => decodeHtml(m[1].trim()));
      if (locs.length > 0) sitemapFound = true;
      for (const loc of locs) {
        const safe = isSafePublicUrl(loc);
        if (!safe || safe.origin !== rootUrl.origin) continue;
        const key = safe.toString();
        if (!seen.has(key)) {
          seen.add(key);
          urls.push(key);
          if (urls.length >= maxPages) break;
        }
      }
    }
  } catch {
    // Ignore missing/unreachable sitemap
  }

  // 2. Fallback/supplement with internal links from root HTML
  if (urls.length < maxPages) {
    try {
      await assertSafePublicUrl(rootUrl.toString());
    const homeRes = await fetch(rootUrl.toString(), {
      redirect: "manual",
        method: "GET",
        signal: AbortSignal.timeout(4000),
        headers: { "User-Agent": "SamiraBot/1.0 (+https://samira-app.vercel.app)" },
      });
      if (homeRes.ok) {
        const html = await readResponseTextLimited(homeRes, 300_000);
        const hrefs = [...html.matchAll(/<a\b[^>]+href=["']([^"'#]+)["']/gi)].map((m) => m[1].trim());
        for (const href of hrefs) {
          if (/^(mailto:|tel:|javascript:|data:)/i.test(href)) continue;
          try {
            const resolved = new URL(href, rootUrl);
            if (resolved.origin !== rootUrl.origin) continue;
            if (/\.(png|jpe?g|webp|gif|svg|pdf|zip|css|js|xml|ico)$/i.test(resolved.pathname)) continue;
            const safe = isSafePublicUrl(resolved.toString());
            if (!safe) continue;
            const key = safe.toString();
            if (!seen.has(key)) {
              seen.add(key);
              urls.push(key);
              if (urls.length >= maxPages) break;
            }
          } catch {
            continue;
          }
        }
      }
    } catch {
      // Ignore
    }
  }

  return { urls, sitemapFound };
}

async function inspectPage(url: string): Promise<CrawledPageSummary> {
  const t0 = Date.now();
  try {
    await assertSafePublicUrl(url);
    const res = await fetch(url, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      headers: {
        "User-Agent": "SamiraBot/1.0 (+https://samira-app.vercel.app)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
      },
    });
    const responseTimeMs = Date.now() - t0;
    const html = res.ok ? await readResponseTextLimited(res, 250_000) : "";

    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    const title = titleMatch ? decodeHtml(titleMatch[1].replace(/\s+/g, " ").trim()) : null;
    const hasMetaDescription =
      /<meta[^>]+name=["']description["'][^>]+content=["'][^"']+["'][^>]*>/i.test(html) ||
      /<meta[^>]+content=["'][^"']+["'][^>]+name=["']description["'][^>]*>/i.test(html);
    const h1Count = [...html.matchAll(/<h1\b[^>]*>/gi)].length;
    const imgTags = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
    const imagesMissingAlt = imgTags.filter((tag) => {
      const altMatch = /\balt=["']([^"']*)["']/i.exec(tag);
      return !altMatch || altMatch[1].trim().length === 0;
    }).length;

    return {
      url,
      status: res.status,
      responseTimeMs,
      title,
      hasMetaDescription,
      h1Count,
      imagesMissingAlt,
    };
  } catch (err) {
    return {
      url,
      status: null,
      responseTimeMs: Date.now() - t0,
      title: null,
      hasMetaDescription: false,
      h1Count: 0,
      imagesMissingAlt: 0,
      error: err instanceof Error ? err.message : "Timeout/Error",
    };
  }
}

export async function crawlSitePages(rawUrl: string, maxPages = 8): Promise<SiteCrawlReport> {
  const rootUrl = isSafePublicUrl(rawUrl);
  if (!rootUrl) {
    throw new Error("Blocked or invalid URL for site crawl.");
  }

  const { urls, sitemapFound } = await discoverUrls(rootUrl, Math.min(Math.max(1, maxPages), 10));
  const pages = await Promise.all(urls.map((u) => inspectPage(u)));

  const titleCounts = new Map<string, number>();
  const brokenPages: string[] = [];
  const missingTitlePages: string[] = [];
  const missingDescriptionPages: string[] = [];

  for (const p of pages) {
    if (p.status === null || p.status >= 400) {
      brokenPages.push(`${p.url} (${p.status ?? p.error ?? "error"})`);
      continue;
    }
    if (!p.title) {
      missingTitlePages.push(p.url);
    } else {
      const key = p.title.toLowerCase();
      titleCounts.set(key, (titleCounts.get(key) ?? 0) + 1);
    }
    if (!p.hasMetaDescription) {
      missingDescriptionPages.push(p.url);
    }
  }

  const duplicateTitles = [...titleCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([title, count]) => `"${title}" (${count} pages)`);

  return {
    rootUrl: rootUrl.toString(),
    sitemapFound,
    discoveredUrlsCount: urls.length,
    pages,
    duplicateTitles,
    brokenPages,
    missingTitlePages,
    missingDescriptionPages,
  };
}

export function formatSiteCrawlForPrompt(report: SiteCrawlReport): string {
  const rows = report.pages.map(
    (p) =>
      `- ${p.url} | HTTP ${p.status ?? "ERR"} | ${p.responseTimeMs} ms | Title: ${p.title ? `"${p.title}"` : "MISSING"} | Desc: ${p.hasMetaDescription ? "Yes" : "NO"} | H1: ${p.h1Count} | MissingAlt: ${p.imagesMissingAlt}`
  );

  return [
    "\n\n## Multi-Page Site Crawl Report (Verified Server Fetch)",
    `Root: ${report.rootUrl} | Sitemap Found: ${report.sitemapFound ? "Yes" : "No"} | Pages Crawled: ${report.pages.length}`,
    "Per-Page Results:",
    rows.join("\n"),
    `Broken Pages: ${report.brokenPages.length > 0 ? report.brokenPages.join(", ") : "None"}`,
    `Duplicate Titles: ${report.duplicateTitles.length > 0 ? report.duplicateTitles.join(", ") : "None"}`,
    `Missing Titles: ${report.missingTitlePages.length > 0 ? report.missingTitlePages.join(", ") : "None"}`,
    `Missing Meta Descriptions: ${report.missingDescriptionPages.length > 0 ? report.missingDescriptionPages.join(", ") : "None"}`,
    "Instructions: Only report findings from the pages listed above. Clearly state how many pages were crawled (not the whole web).",
  ].join("\n");
}
