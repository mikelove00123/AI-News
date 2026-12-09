import { NewsArticle } from "@/types/news";

export interface RankedArticle extends NewsArticle {
  priority: number;
}

/**
 * Normalize Thai and English headlines for deduplication:
 * - Strip trailing " - Source Name" suffixes (common in Google News)
 * - Lowercase, remove punctuation, collapse whitespace
 */
export function normalizeHeadline(title: string): string {
  return title
    .replace(/\s[-–—|]\s[^-–—|]{2,45}$/, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Create character trigrams (works well for Thai text where words have no spaces)
 */
function buildTrigrams(text: string): Set<string> {
  const compact = text.replace(/\s+/g, "");
  const grams = new Set<string>();
  if (compact.length < 3) {
    if (compact.length > 0) grams.add(compact);
    return grams;
  }
  for (let i = 0; i <= compact.length - 3; i++) {
    grams.add(compact.slice(i, i + 3));
  }
  return grams;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  for (const item of smaller) {
    if (larger.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function canonicalUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (key.startsWith("utm_") || key === "fbclid" || key === "ref") {
        parsed.searchParams.delete(key);
      }
    }
    return `${parsed.hostname}${parsed.pathname}${parsed.search}`.replace(/\/$/, "");
  } catch {
    return rawUrl;
  }
}

function scoreArticle(article: RankedArticle): number {
  let score = article.priority * 10;
  if (article.thumbnail) score += 5;
  if (article.summary && article.summary.length > 40) score += 3;
  if (article.isResolved) score += 4;
  return score;
}

interface KeptEntry {
  article: NewsArticle;
  trigrams: Set<string>;
  sources: Set<string>;
}

/**
 * Deduplicate articles across sources by exact canonical URL, exact normalized headline,
 * and fuzzy Thai trigram similarity (>= 0.60). Keeps the higher-quality article and
 * tracks `buzzCount` (how many distinct sources/feeds are covering the same story)
 * to power the Engagement Ranking Engine.
 */
export function deduplicateArticles(items: RankedArticle[]): {
  articles: NewsArticle[];
  duplicatesRemoved: number;
} {
  const sorted = [...items].sort((a, b) => {
    const scoreDiff = scoreArticle(b) - scoreArticle(a);
    if (scoreDiff !== 0) return scoreDiff;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });

  const urlToEntry = new Map<string, KeptEntry>();
  const titleToEntry = new Map<string, KeptEntry>();
  const keptEntries: KeptEntry[] = [];

  for (const item of sorted) {
    const canonUrl = canonicalUrl(item.url);
    const normTitle = normalizeHeadline(item.title);
    const trigrams = buildTrigrams(normTitle);

    let matchedEntry: KeptEntry | undefined =
      urlToEntry.get(canonUrl) ||
      (normTitle.length > 0 ? titleToEntry.get(normTitle) : undefined);

    if (!matchedEntry && trigrams.size > 0) {
      for (const existing of keptEntries) {
        if (jaccardSimilarity(trigrams, existing.trigrams) >= 0.6) {
          matchedEntry = existing;
          break;
        }
      }
    }

    if (matchedEntry) {
      // Increment cross-source buzz signal when multiple feeds cover the same story
      matchedEntry.sources.add(item.source);
      matchedEntry.article.buzzCount = Math.max(
        matchedEntry.article.buzzCount ?? 1,
        matchedEntry.sources.size,
        (matchedEntry.article.buzzCount ?? 1) + (item.buzzCount ? item.buzzCount - 1 : 0)
      );
      if (item.inTrendingFeed) {
        matchedEntry.article.inTrendingFeed = true;
      }
      continue;
    }

    const { priority: _priority, ...cleanArticle } = item;
    const sources = new Set<string>([cleanArticle.source]);
    cleanArticle.buzzCount = Math.max(cleanArticle.buzzCount ?? 1, 1);

    const entry: KeptEntry = {
      article: cleanArticle,
      trigrams,
      sources,
    };

    urlToEntry.set(canonUrl, entry);
    if (normTitle.length > 0) {
      titleToEntry.set(normTitle, entry);
    }
    keptEntries.push(entry);
  }

  const kept = keptEntries.map((e) => e.article);
  kept.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  return {
    articles: kept,
    duplicatesRemoved: items.length - kept.length,
  };
}
