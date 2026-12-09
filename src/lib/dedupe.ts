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
    // Strip common tracking query params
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

/**
 * Deduplicate articles across sources by exact canonical URL, exact normalized headline,
 * and fuzzy Thai trigram similarity (>= 0.65). Keeps the higher-quality article.
 */
export function deduplicateArticles(items: RankedArticle[]): {
  articles: NewsArticle[];
  duplicatesRemoved: number;
} {
  // Sort best-quality candidates first so direct sources with thumbnails win
  const sorted = [...items].sort((a, b) => {
    const scoreDiff = scoreArticle(b) - scoreArticle(a);
    if (scoreDiff !== 0) return scoreDiff;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });

  const seenUrls = new Set<string>();
  const seenNormalized = new Set<string>();
  const keptTrigrams: Set<string>[] = [];
  const kept: NewsArticle[] = [];

  for (const item of sorted) {
    const canonUrl = canonicalUrl(item.url);
    const normTitle = normalizeHeadline(item.title);

    if (seenUrls.has(canonUrl)) {
      continue;
    }

    if (normTitle.length > 0 && seenNormalized.has(normTitle)) {
      continue;
    }

    const trigrams = buildTrigrams(normTitle);
    let isNearDuplicate = false;
    for (const existing of keptTrigrams) {
      if (jaccardSimilarity(trigrams, existing) >= 0.65) {
        isNearDuplicate = true;
        break;
      }
    }

    if (isNearDuplicate) {
      continue;
    }

    seenUrls.add(canonUrl);
    if (normTitle.length > 0) {
      seenNormalized.add(normTitle);
      keptTrigrams.push(trigrams);
    }

    const { priority: _priority, ...cleanArticle } = item;
    kept.push(cleanArticle);
  }

  // Final sort by newest publish date first
  kept.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  return {
    articles: kept,
    duplicatesRemoved: items.length - kept.length,
  };
}
