import { assertSafePublicUrl, readResponseTextLimited } from "./safe-fetch";
export interface WebsiteScanResult {
  requestedUrl: string;
  finalUrl: string;
  status: number;
  ok: boolean;
  isHttps: boolean;
  responseTimeMs: number;
  sizeKb: number;
  title: string | null;
  metaDescription: string | null;
  hasViewport: boolean;
  hasCanonical: boolean;
  h1Count: number;
  firstH1: string | null;
  imageCount: number;
  imagesMissingAlt: number;
  linkCount: number;
  checkedLinksCount: number;
  brokenLinks: { url: string; status: string }[];
  securityHeaders: {
    hsts: boolean;
    csp: boolean;
    xFrameOptions: boolean;
    xContentTypeOptions: boolean;
  };
  textExcerpt: string;
  issues: string[];
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.startsWith("fc") ||
    h.startsWith("fd") ||
    h.startsWith("fe80:")
  ) {
    return true;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

export function isSafePublicUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname || isPrivateOrLocalHostname(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractUrlFromPrompt(prompt: string): string | null {
  const explicit = prompt.match(/https?:\/\/[^\s<>"')\]]+/i);
  if (explicit) {
    const cleaned = explicit[0].replace(/[.,;:!?]+$/, "");
    return isSafePublicUrl(cleaned) ? cleaned : null;
  }

  const wantsScan = /\b(scan|check|audit|inspect|review|analyze|fetch|visit|crawl|website|site|page|url)\b/i.test(
    prompt
  );
  if (!wantsScan) return null;

  const domainMatch = prompt.match(
    /(?<![@\w.-])(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|in|org|net|io|co|app|dev|ai|info|biz|me|tech|xyz)(?:\/[^\s<>"')\]]*)?/i
  );
  if (!domainMatch) return null;

  const candidate = `https://${domainMatch[0].replace(/[.,;:!?]+$/, "")}`;
  return isSafePublicUrl(candidate) ? candidate : null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}


async function checkSampleLinks(
  rawHtml: string,
  baseUrl: URL,
  maxLinks = 10
): Promise<{ checkedCount: number; broken: { url: string; status: string }[] }> {
  const hrefs = [...rawHtml.matchAll(/<a\b[^>]+href=["']([^"'#]+)["']/gi)].map((m) =>
    m[1].trim()
  );
  const uniqueUrls: string[] = [];
  const seen = new Set<string>();

  for (const href of hrefs) {
    if (/^(mailto:|tel:|javascript:|data:)/i.test(href)) continue;
    try {
      const resolved = new URL(href, baseUrl);
      const safe = isSafePublicUrl(resolved.toString());
      if (!safe) continue;
      const key = safe.toString();
      if (seen.has(key)) continue;
      seen.add(key);
      uniqueUrls.push(key);
      if (uniqueUrls.length >= maxLinks) break;
    } catch {
      continue;
    }
  }

  const broken: { url: string; status: string }[] = [];
  await Promise.all(
    uniqueUrls.map(async (url) => {
      try {
        await assertSafePublicUrl(url);
    let r = await fetch(url, {
          method: "HEAD",
          redirect: "manual",
          signal: AbortSignal.timeout(3000),
          headers: { "User-Agent": "SamiraBot/1.0 (+https://samira-app.vercel.app)" },
        });
        if (r.status === 405 || r.status === 403) {
          r = await fetch(url, {
            method: "GET",
            redirect: "manual",
            signal: AbortSignal.timeout(3000),
            headers: { "User-Agent": "SamiraBot/1.0 (+https://samira-app.vercel.app)" },
          });
        }
        if (r.status >= 400) {
          broken.push({ url, status: `HTTP ${r.status}` });
        }
      } catch {
        broken.push({ url, status: "Unreachable / Timeout" });
      }
    })
  );

  return { checkedCount: uniqueUrls.length, broken };
}

export async function scanPublicWebsite(rawUrl: string): Promise<WebsiteScanResult> {
  let currentUrl = isSafePublicUrl(rawUrl);
  if (!currentUrl) {
    throw new Error("Blocked or invalid URL. Only public http/https websites are allowed.");
  }

  const startedAt = Date.now();
  let res: Response | null = null;

  for (let hop = 0; hop <= 3; hop++) {
    await assertSafePublicUrl(currentUrl.toString());
      res = await fetch(currentUrl.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "SamiraBot/1.0 (+https://samira-app.vercel.app)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) break;
      const nextUrl = isSafePublicUrl(new URL(location, currentUrl).toString());
      if (!nextUrl) {
        throw new Error("Redirect target was blocked by SSRF safety policy.");
      }
      currentUrl = nextUrl;
      continue;
    }
    break;
  }

  if (!res) {
    throw new Error("No response received from target website.");
  }

  const responseTimeMs = Date.now() - startedAt;
  const rawHtml = await readResponseTextLimited(res, 500_000);
  const sizeKb = Math.round((Buffer.byteLength(rawHtml, "utf8") / 1024) * 10) / 10;

  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(rawHtml);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, " ").trim()) : null;

  const descMatch =
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i.exec(rawHtml) ||
    /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i.exec(rawHtml);
  const metaDescription = descMatch ? decodeHtmlEntities(descMatch[1].trim()) : null;

  const hasViewport = /<meta[^>]+name=["']viewport["'][^>]*>/i.test(rawHtml);
  const hasCanonical = /<link[^>]+rel=["']canonical["'][^>]*>/i.test(rawHtml);

  const h1Matches = [...rawHtml.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)];
  const h1Count = h1Matches.length;
  const firstH1 = h1Count > 0 ? stripTags(h1Matches[0][1]).slice(0, 140) : null;

  const imgTags = [...rawHtml.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const imageCount = imgTags.length;
  const imagesMissingAlt = imgTags.filter((tag) => {
    const altMatch = /\balt=["']([^"']*)["']/i.exec(tag);
    return !altMatch || altMatch[1].trim().length === 0;
  }).length;

  const linkCount = [...rawHtml.matchAll(/<a\b[^>]+href=["'][^"']+["']/gi)].length;
  const linkCheck = await checkSampleLinks(rawHtml, currentUrl, 6);

  const securityHeaders = {
    hsts: res.headers.has("strict-transport-security"),
    csp: res.headers.has("content-security-policy"),
    xFrameOptions: res.headers.has("x-frame-options"),
    xContentTypeOptions: res.headers.has("x-content-type-options"),
  };

  const isHttps = currentUrl.protocol === "https:";
  const issues: string[] = [];
  if (!res.ok) issues.push(`HTTP error status ${res.status}.`);
  if (!isHttps) issues.push("Website is not served over HTTPS.");
  if (!title) issues.push("Missing <title> tag.");
  else if (title.length < 20 || title.length > 65)
    issues.push(`Title length is ${title.length} chars (recommended 20–65).`);
  if (!metaDescription) issues.push("Missing meta description.");
  else if (metaDescription.length < 70 || metaDescription.length > 160)
    issues.push(`Meta description length is ${metaDescription.length} chars (recommended 70–160).`);
  if (!hasViewport) issues.push("Missing mobile viewport meta tag.");
  if (!hasCanonical) issues.push("Missing canonical link tag.");
  if (h1Count === 0) issues.push("No <h1> heading found.");
  else if (h1Count > 1) issues.push(`Multiple <h1> headings found (${h1Count}).`);
  if (imagesMissingAlt > 0)
    issues.push(`${imagesMissingAlt} of ${imageCount} <img> tags are missing descriptive alt text.`);
  if (!securityHeaders.hsts) issues.push("Missing Strict-Transport-Security (HSTS) header.");
  if (!securityHeaders.csp) issues.push("Missing Content-Security-Policy (CSP) header.");
  if (!securityHeaders.xFrameOptions) issues.push("Missing X-Frame-Options header.");
  if (!securityHeaders.xContentTypeOptions) issues.push("Missing X-Content-Type-Options header.");
  if (responseTimeMs > 2500) issues.push(`Slow initial HTML response (${responseTimeMs} ms).`);
  if (linkCheck.broken.length > 0) {
    issues.push(
      `${linkCheck.broken.length} broken link(s) detected out of ${linkCheck.checkedCount} checked: ` +
        linkCheck.broken.map((b) => `${b.url} (${b.status})`).join(", ")
    );
  }

  return {
    requestedUrl: rawUrl,
    finalUrl: currentUrl.toString(),
    status: res.status,
    ok: res.ok,
    isHttps,
    responseTimeMs,
    sizeKb,
    title,
    metaDescription,
    hasViewport,
    hasCanonical,
    h1Count,
    firstH1,
    imageCount,
    imagesMissingAlt,
    linkCount,
    checkedLinksCount: linkCheck.checkedCount,
    brokenLinks: linkCheck.broken,
    securityHeaders,
    textExcerpt: stripTags(rawHtml).slice(0, 1500),
    issues,
  };
}

export function formatWebsiteScanForPrompt(scan: WebsiteScanResult): string {
  const issueLines =
    scan.issues.length > 0
      ? scan.issues.map((item) => `- ${item}`).join("\n")
      : "- No obvious issues detected in the initial HTML/header scan.";

  return [
    "\n\n## Live Website Scan Report (Verified Server Fetch)",
    `Final URL: ${scan.finalUrl}`,
    `HTTP Status: ${scan.status} | HTTPS: ${scan.isHttps ? "Yes" : "No"} | Response Time: ${scan.responseTimeMs} ms | HTML Size: ${scan.sizeKb} KB`,
    `Title (${scan.title?.length ?? 0} chars): ${scan.title ?? "MISSING"}`,
    `Meta Description (${scan.metaDescription?.length ?? 0} chars): ${scan.metaDescription ?? "MISSING"}`,
    `Viewport: ${scan.hasViewport ? "Yes" : "No"} | Canonical: ${scan.hasCanonical ? "Yes" : "No"} | H1 Count: ${scan.h1Count}${scan.firstH1 ? ` ("${scan.firstH1}")` : ""}`,
    `Images: ${scan.imageCount} total (${scan.imagesMissingAlt} missing alt) | Links: ${scan.linkCount} total (${scan.checkedLinksCount} checked, ${scan.brokenLinks.length} broken)`,
    `Security Headers: HSTS=${scan.securityHeaders.hsts ? "Yes" : "No"}, CSP=${scan.securityHeaders.csp ? "Yes" : "No"}, X-Frame-Options=${scan.securityHeaders.xFrameOptions ? "Yes" : "No"}, X-Content-Type-Options=${scan.securityHeaders.xContentTypeOptions ? "Yes" : "No"}`,
    "Detected Issues:",
    issueLines,
    `Visible Text Excerpt: ${scan.textExcerpt}`,
    "Instructions: Base your answer strictly on this verified scan report. Provide concrete fixes for each detected issue. Note clearly that deep JS rendering/Core Web Vitals/broken-link crawling require specialized browser tools and that live server files cannot be auto-edited without repository approval.",
  ].join("\n");
}
