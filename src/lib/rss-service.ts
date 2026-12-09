import crypto from "crypto";
import Parser from "rss-parser";
import { RSS_FEEDS, FeedConfig } from "@/lib/feeds";
import { deduplicateArticles, RankedArticle } from "@/lib/dedupe";
import { selectTop5EngagementPicks } from "@/lib/top-picks";
import { isGoogleNewsUrl, resolveUrlsInBatch } from "@/lib/url-resolver";
import { FeedStatus, NewsApiResponse } from "@/types/news";

const CACHE_TTL_MS = 12 * 60 * 1000; // 12 minutes (within 10-15 min requirement)
const FEED_TIMEOUT_MS = 9000;
const MAX_ITEMS_DIRECT_FEED = 15;
const MAX_ITEMS_GNEWS_FEED = 10;

interface RawCustomItem {
  title?: string;
  link?: string;
  pubDate?: string;
  isoDate?: string;
  content?: string;
  contentSnippet?: string;
  summary?: string;
  enclosure?: { url?: string; type?: string };
  source?: string | { _?: string; $?: { url?: string } };
  mediaContent?: { $?: { url?: string } } | Array<{ $?: { url?: string } }>;
  mediaThumbnail?: { $?: { url?: string } } | Array<{ $?: { url?: string } }>;
  contentEncoded?: string;
}

const parser = new Parser<Record<string, unknown>, RawCustomItem>({
  timeout: FEED_TIMEOUT_MS,
  headers: {
    "User-Agent":
      "Mozilla/5.0 (compatible; ThaiNewsStudioBot/1.0; +https://localhost)",
    Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
  },
  customFields: {
    item: [
      ["media:content", "mediaContent"],
      ["media:thumbnail", "mediaThumbnail"],
      ["content:encoded", "contentEncoded"],
      ["source", "source"],
    ],
  },
});

interface CachedNewsPayload {
  response: NewsApiResponse;
  expiresAt: number;
}

// Persist cache across Next.js dev hot-reloads using globalThis
const globalForCache = globalThis as unknown as {
  __thaiNewsCache?: CachedNewsPayload | null;
  __thaiNewsInFlight?: Promise<NewsApiResponse> | null;
};

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractImageFromHtml(html?: string): string | null {
  if (!html) return null;
  const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && imgMatch[1] && imgMatch[1].startsWith("http")) {
    return imgMatch[1];
  }
  return null;
}

function extractThumbnail(item: RawCustomItem): string | null {
  // 1. media:content
  if (item.mediaContent) {
    const media = Array.isArray(item.mediaContent)
      ? item.mediaContent[0]
      : item.mediaContent;
    if (media?.$?.url && media.$.url.startsWith("http")) {
      return media.$.url;
    }
  }

  // 2. media:thumbnail
  if (item.mediaThumbnail) {
    const thumb = Array.isArray(item.mediaThumbnail)
      ? item.mediaThumbnail[0]
      : item.mediaThumbnail;
    if (thumb?.$?.url && thumb.$.url.startsWith("http")) {
      return thumb.$.url;
    }
  }

  // 3. enclosure
  if (
    item.enclosure?.url &&
    item.enclosure.url.startsWith("http") &&
    (!item.enclosure.type || item.enclosure.type.startsWith("image/"))
  ) {
    return item.enclosure.url;
  }

  // 4. First <img> in content:encoded or content
  const fromEncoded = extractImageFromHtml(item.contentEncoded);
  if (fromEncoded) return fromEncoded;

  const fromContent = extractImageFromHtml(item.content);
  if (fromContent) return fromContent;

  return null;
}

function extractGoogleNewsSource(
  item: RawCustomItem,
  fallbackName: string
): { cleanTitle: string; sourceName: string } {
  const rawTitle = (item.title ?? "").trim();
  let sourceName = fallbackName;

  if (typeof item.source === "string" && item.source.trim()) {
    sourceName = item.source.trim();
  } else if (
    item.source &&
    typeof item.source === "object" &&
    typeof item.source._ === "string" &&
    item.source._.trim()
  ) {
    sourceName = item.source._.trim();
  }

  // Google News appends " - Publisher Name" to headlines
  const dashMatch = rawTitle.match(/^(.+?)\s+[-–—]\s+([^-–—]{2,50})$/);
  if (dashMatch) {
    const possibleTitle = dashMatch[1].trim();
    const possibleSource = dashMatch[2].trim();
    if (sourceName === fallbackName || possibleSource === sourceName) {
      return { cleanTitle: possibleTitle, sourceName: possibleSource };
    }
  }

  return { cleanTitle: rawTitle, sourceName };
}

function buildSummary(item: RawCustomItem, cleanTitle: string, isGoogleNews?: boolean): string {
  const raw =
    item.contentSnippet ||
    item.summary ||
    (item.content ? stripHtml(item.content) : "") ||
    (item.contentEncoded ? stripHtml(item.contentEncoded) : "");

  const cleaned = stripHtml(raw)
    .replace(/\s*\[…\]\s*The post\b[\s\S]*$/i, "...")
    .replace(/\s*\[\.\.\.\]\s*The post\b[\s\S]*$/i, "...")
    .replace(/\s*The post .* appeared first on .*$/i, "")
    .trim();

  // Google News RSS descriptions often just repeat the headline + source
  if (
    !cleaned ||
    (isGoogleNews && cleaned.startsWith(cleanTitle.slice(0, 24)))
  ) {
    return "อ่านรายละเอียดข่าวฉบับเต็มและข้อมูลอัปเดตล่าสุดจากแหล่งข่าวต้นทาง";
  }

  if (cleaned.length > 220) {
    return `${cleaned.slice(0, 217).trim()}...`;
  }

  return cleaned;
}

function parsePublishedDate(item: RawCustomItem): string {
  const raw = item.isoDate || item.pubDate;
  if (raw) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString();
    }
  }
  return new Date().toISOString();
}

async function fetchSingleFeed(
  feed: FeedConfig
): Promise<{ items: RankedArticle[]; status: FeedStatus }> {
  try {
    const parsed = await parser.parseURL(feed.url);
    const limit = feed.isGoogleNews ? MAX_ITEMS_GNEWS_FEED : MAX_ITEMS_DIRECT_FEED;
    const rawItems = (parsed.items ?? []).slice(0, limit);

    const articles: RankedArticle[] = [];
    for (const item of rawItems) {
      const link = item.link?.trim();
      const rawTitle = item.title?.trim();
      if (!link || !rawTitle) continue;

      const { cleanTitle, sourceName } = feed.isGoogleNews
        ? extractGoogleNewsSource(item, feed.name)
        : { cleanTitle: rawTitle, sourceName: feed.name };

      const summary = buildSummary(item, cleanTitle, feed.isGoogleNews);
      const publishedAt = parsePublishedDate(item);
      const thumbnail = extractThumbnail(item);
      const id = crypto
        .createHash("sha1")
        .update(`${feed.category}:${link}`)
        .digest("hex")
        .slice(0, 14);

      articles.push({
        id,
        title: cleanTitle,
        summary,
        url: link,
        originalUrl: link,
        isResolved: !isGoogleNewsUrl(link),
        source: sourceName,
        category: feed.category,
        publishedAt,
        thumbnail,
        priority: feed.priority,
        inTrendingFeed: feed.category === "trending",
      });
    }

    return {
      items: articles,
      status: {
        id: feed.id,
        name: feed.name,
        category: feed.category,
        ok: true,
        itemCount: articles.length,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown feed error";
    console.warn(`[RSS] Failed to fetch ${feed.name} (${feed.url}): ${message}`);
    return {
      items: [],
      status: {
        id: feed.id,
        name: feed.name,
        category: feed.category,
        ok: false,
        itemCount: 0,
        error: message,
      },
    };
  }
}

async function fetchAndAggregateFresh(): Promise<NewsApiResponse> {
  const results = await Promise.allSettled(
    RSS_FEEDS.map((feed) => fetchSingleFeed(feed))
  );

  const allItems: RankedArticle[] = [];
  const feedStatuses: FeedStatus[] = [];

  for (let i = 0; i < results.length; i++) {
    const res = results[i];
    const feed = RSS_FEEDS[i];
    if (res.status === "fulfilled") {
      allItems.push(...res.value.items);
      feedStatuses.push(res.value.status);
    } else {
      feedStatuses.push({
        id: feed.id,
        name: feed.name,
        category: feed.category,
        ok: false,
        itemCount: 0,
        error: String(res.reason ?? "Feed rejected"),
      });
    }
  }

  // First pass deduplication before resolving Google News URLs (saves network calls on already-duplicated items)
  const preDedup = deduplicateArticles(allItems);

  // Resolve Google News redirect URLs in parallel with concurrency limit
  const googleNewsUrls = preDedup.articles
    .filter((a) => isGoogleNewsUrl(a.url))
    .map((a) => a.url);

  if (googleNewsUrls.length > 0) {
    const resolvedMap = await resolveUrlsInBatch(googleNewsUrls, 10, 9500);
    for (const article of preDedup.articles) {
      const resolved = resolvedMap.get(article.url);
      if (resolved) {
        article.url = resolved.url;
        article.isResolved = resolved.isResolved;
      }
    }
  }

  // Second pass deduplication in case resolved Google News URLs now match direct RSS URLs
  const finalDedup = deduplicateArticles(
    preDedup.articles.map((a) => ({
      ...a,
      priority: a.originalUrl === a.url ? 3 : 1,
    }))
  );

  const now = new Date();
  const expiresAt = new Date(now.getTime() + CACHE_TTL_MS);
  const topPicks = selectTop5EngagementPicks(finalDedup.articles);

  const payload: NewsApiResponse = {
    articles: finalDedup.articles,
    topPicks,
    cached: false,
    fetchedAt: now.toISOString(),
    cacheExpiresAt: expiresAt.toISOString(),
    totalBeforeDedup: allItems.length,
    duplicatesRemoved: allItems.length - finalDedup.articles.length,
    feedStatuses,
  };

  globalForCache.__thaiNewsCache = {
    response: payload,
    expiresAt: expiresAt.getTime(),
  };

  return payload;
}

export async function getAggregatedNews(forceRefresh = false): Promise<NewsApiResponse> {
  const now = Date.now();
  const cached = globalForCache.__thaiNewsCache;

  if (!forceRefresh && cached && now < cached.expiresAt) {
    return {
      ...cached.response,
      cached: true,
    };
  }

  // Coalesce concurrent requests so we don't stampede RSS feeds
  if (!forceRefresh && globalForCache.__thaiNewsInFlight) {
    return globalForCache.__thaiNewsInFlight;
  }

  const promise = fetchAndAggregateFresh().finally(() => {
    globalForCache.__thaiNewsInFlight = null;
  });

  globalForCache.__thaiNewsInFlight = promise;
  return promise;
}
