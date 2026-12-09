const RESOLVED_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MAX_CACHE_SIZE = 2000;
const RESOLVE_TIMEOUT_MS = 4500;

interface CacheEntry {
  url: string;
  resolved: boolean;
  resolvedAt: number;
}

const resolvedUrlCache = new Map<string, CacheEntry>();

const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export function isGoogleNewsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.hostname === "news.google.com" &&
      (parsed.pathname.includes("/articles/") || parsed.pathname.includes("/read/"))
    );
  } catch {
    return false;
  }
}

function extractArticleId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const segments = parsed.pathname.split("/").filter(Boolean);
    const markerIndex = segments.findIndex((s) => s === "articles" || s === "read");
    if (markerIndex !== -1 && segments[markerIndex + 1]) {
      return segments[markerIndex + 1];
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Strategy 1: Decode legacy base64url protobuf Google News article IDs directly.
 * Modern IDs starting with "AU_yqL" require Strategy 2 (batchexecute).
 */
function tryDecodeLegacyBase64(articleId: string): string | null {
  try {
    const normalized = articleId.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const buf = Buffer.from(padded, "base64");
    const latin1 = buf.toString("latin1");

    // Modern opaque tokens start with AU_yqL inside the decoded payload
    if (latin1.includes("AU_yqL")) {
      return null;
    }

    const match = latin1.match(/https?:\/\/[^\s\x00-\x1f\x7f-\xff"'<>\\]+/);
    if (match && match[0]) {
      // Strip trailing protobuf delimiter bytes if any leaked into ASCII range
      const candidate = match[0].replace(/[\u0000-\u001f]+.*$/, "");
      const validated = new URL(candidate);
      if (validated.hostname !== "news.google.com") {
        return validated.toString();
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Strategy 2: Resolve modern Google News URLs (AU_yqL) using Google News's
 * DotsSplashUi batchexecute endpoint with signature/timestamp from the article page.
 */
async function tryBatchExecuteDecode(articleId: string): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), RESOLVE_TIMEOUT_MS);

  try {
    const pageUrl = `https://news.google.com/rss/articles/${articleId}`;
    const pageRes = await fetch(pageUrl, {
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        "Accept-Language": "th-TH,th;q=0.9,en-US;q=0.8,en;q=0.7",
      },
      redirect: "follow",
      signal: controller.signal,
    });

    // Sometimes Google News redirects straight to the destination
    if (
      pageRes.url &&
      !pageRes.url.includes("news.google.com") &&
      !pageRes.url.includes("consent.google.com")
    ) {
      return pageRes.url;
    }

    const html = await pageRes.text();
    const sgMatch = html.match(/data-n-a-sg="([^"]+)"/);
    const tsMatch = html.match(/data-n-a-ts="([^"]+)"/);

    if (!sgMatch || !tsMatch) {
      return null;
    }

    const signature = sgMatch[1];
    const timestamp = tsMatch[1];

    const innerPayload = JSON.stringify([
      "garturlreq",
      [
        ["th", "TH", ["FINANCE_TOP_INDICES", "WEB_TEST_1_0_0"], null, null, 1, 1, "TH:th", null, 180, null, null, null, null, null, 0, null, null, [1608992183, 723341000]],
        "th",
        "TH",
        1,
        [2, 3, 4, 8],
        1,
        0,
        "655000234",
        0,
        0,
        null,
        0,
      ],
      articleId,
      Number(timestamp),
      signature,
    ]);

    const outerPayload = JSON.stringify([[["Fbv4je", innerPayload, null, "generic"]]]);
    const body = new URLSearchParams({ "f.req": outerPayload }).toString();

    const batchRes = await fetch(
      "https://news.google.com/_/DotsSplashUi/data/batchexecute",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": BROWSER_USER_AGENT,
          Referer: "https://news.google.com/",
        },
        body,
        signal: controller.signal,
      }
    );

    if (!batchRes.ok) {
      return null;
    }

    const batchText = await batchRes.text();
    // Response contains escaped JSON array: ["garturlres","https://...",1]
    const gartMatch = batchText.match(/garturlres\\",\\"(https?:\/\/[^\\"]+)\\"/);
    if (gartMatch && gartMatch[1]) {
      const decoded = gartMatch[1].replace(/\\u003d/g, "=").replace(/\\u0026/g, "&");
      const validated = new URL(decoded);
      if (validated.hostname !== "news.google.com") {
        return validated.toString();
      }
    }

    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Strategy 3: Simple HTTP redirect follow fallback.
 */
async function tryHttpRedirect(rawUrl: string): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), RESOLVE_TIMEOUT_MS);

  try {
    const res = await fetch(rawUrl, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
      },
      signal: controller.signal,
    });

    if (
      res.url &&
      !res.url.includes("news.google.com") &&
      !res.url.includes("consent.google.com")
    ) {
      return res.url;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function setCache(key: string, entry: CacheEntry) {
  if (resolvedUrlCache.size >= MAX_CACHE_SIZE) {
    const firstKey = resolvedUrlCache.keys().next().value;
    if (firstKey) {
      resolvedUrlCache.delete(firstKey);
    }
  }
  resolvedUrlCache.set(key, entry);
}

export async function resolveGoogleNewsUrl(
  rawUrl: string
): Promise<{ url: string; isResolved: boolean }> {
  if (!isGoogleNewsUrl(rawUrl)) {
    return { url: rawUrl, isResolved: true };
  }

  const now = Date.now();
  const cached = resolvedUrlCache.get(rawUrl);
  if (cached && now - cached.resolvedAt < RESOLVED_CACHE_TTL_MS) {
    return { url: cached.url, isResolved: cached.resolved };
  }

  const articleId = extractArticleId(rawUrl);
  if (articleId) {
    // Strategy 1: Instant base64 decode for legacy links
    const legacyUrl = tryDecodeLegacyBase64(articleId);
    if (legacyUrl) {
      setCache(rawUrl, { url: legacyUrl, resolved: true, resolvedAt: now });
      return { url: legacyUrl, isResolved: true };
    }

    // Strategy 2: Modern batchexecute decoder
    const batchUrl = await tryBatchExecuteDecode(articleId);
    if (batchUrl) {
      setCache(rawUrl, { url: batchUrl, resolved: true, resolvedAt: now });
      return { url: batchUrl, isResolved: true };
    }
  }

  // Strategy 3: HTTP redirect follow fallback
  const redirectUrl = await tryHttpRedirect(rawUrl);
  if (redirectUrl) {
    setCache(rawUrl, { url: redirectUrl, resolved: true, resolvedAt: now });
    return { url: redirectUrl, isResolved: true };
  }

  // Cache failed attempt briefly (don't cache permanently so a retry can succeed)
  return { url: rawUrl, isResolved: false };
}

export async function resolveUrlsInBatch(
  urls: string[],
  concurrency = 8
): Promise<Map<string, { url: string; isResolved: boolean }>> {
  const results = new Map<string, { url: string; isResolved: boolean }>();
  const uniqueUrls = Array.from(new Set(urls));

  let index = 0;
  async function worker() {
    while (index < uniqueUrls.length) {
      const current = uniqueUrls[index++];
      const resolved = await resolveGoogleNewsUrl(current);
      results.set(current, resolved);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, uniqueUrls.length) },
    () => worker()
  );
  await Promise.all(workers);

  return results;
}
