import dns from "node:dns/promises";
import net from "node:net";

const ALLOWED_CONTENT_TYPES = [
  "text/html",
  "application/xhtml+xml",
  "application/xml",
  "text/xml",
  "text/plain",
];

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export function isNonPublicIp(address: string): boolean {
  const clean = address.trim().toLowerCase();
  if (net.isIPv4(clean)) return isPrivateIpv4(clean);
  if (!net.isIPv6(clean)) return true;

  if (clean === "::" || clean === "::1") return true;
  if (clean.startsWith("fc") || clean.startsWith("fd")) return true; // fc00::/7
  if (clean.startsWith("fe8") || clean.startsWith("fe9") || clean.startsWith("fea") || clean.startsWith("feb")) return true; // fe80::/10
  if (clean.startsWith("ff")) return true; // multicast

  const v4Mapped = clean.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4Mapped) return isPrivateIpv4(v4Mapped[1]);
  return false;
}

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Blocked protocol: ${parsed.protocol}`);
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("Blocked local hostname");
  }
  if (net.isIP(host)) {
    if (isNonPublicIp(host)) throw new Error("Blocked non-public IP address");
    return parsed;
  }
  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (records.length === 0) throw new Error("DNS resolution returned no records");
  for (const rec of records) {
    if (isNonPublicIp(rec.address)) {
      throw new Error("Blocked hostname resolving to non-public IP");
    }
  }
  return parsed;
}

export interface SafeFetchOptions {
  maxBytes: number;
  maxRedirects?: number;
  timeoutMs?: number;
  userAgent?: string;
}

export interface SafeFetchResult {
  url: string;
  status: number;
  contentType: string;
  headers: Headers;
  body: string;
}

export async function safeFetchText(
  initialUrl: string,
  options: SafeFetchOptions
): Promise<SafeFetchResult> {
  const maxRedirects = options.maxRedirects ?? 3;
  const timeoutMs = options.timeoutMs ?? 6000;
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const validated = await assertSafePublicUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let res: Response;
    try {
      res = await fetch(validated.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": options.userAgent ?? "SamiraSiteAuditor/2.0",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.5",
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new Error("Redirect missing Location header");
      if (hop === maxRedirects) throw new Error("Too many redirects");
      currentUrl = new URL(location, validated).toString();
      continue;
    }

    const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
    const allowedType =
      !contentType || ALLOWED_CONTENT_TYPES.some((t) => contentType.includes(t));
    if (!allowedType) {
      await res.body?.cancel().catch(() => {});
      throw new Error(`Unsupported content type: ${contentType}`);
    }

    const reader = res.body?.getReader();
    if (!reader) {
      return {
        url: validated.toString(),
        status: res.status,
        contentType,
        headers: res.headers,
        body: "",
      };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > options.maxBytes) {
          await reader.cancel().catch(() => {});
          break;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    const merged = new Uint8Array(Math.min(totalBytes, options.maxBytes));
    let offset = 0;
    for (const c of chunks) {
      const slice = offset + c.byteLength > merged.byteLength
        ? c.subarray(0, merged.byteLength - offset)
        : c;
      merged.set(slice, offset);
      offset += slice.byteLength;
      if (offset >= merged.byteLength) break;
    }

    return {
      url: validated.toString(),
      status: res.status,
      contentType,
      headers: res.headers,
      body: new TextDecoder("utf-8", { fatal: false }).decode(merged),
    };
  }

  throw new Error("Redirect loop limit exceeded");
}

export async function readResponseTextLimited(
  res: Response,
  maxBytes: number
): Promise<string> {
  const ct = (res.headers.get("content-type") ?? "").toLowerCase();
  const allowed = !ct || ALLOWED_CONTENT_TYPES.some((t) => ct.includes(t));
  if (!allowed) {
    await res.body?.cancel().catch(() => {});
    return "";
  }
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(Math.min(totalBytes, maxBytes));
  let offset = 0;
  for (const c of chunks) {
    const slice = offset + c.byteLength > merged.byteLength
      ? c.subarray(0, merged.byteLength - offset)
      : c;
    merged.set(slice, offset);
    offset += slice.byteLength;
    if (offset >= merged.byteLength) break;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}
