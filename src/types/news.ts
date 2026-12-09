export type CategoryId =
  | "all"
  | "trending"
  | "thailand"
  | "finance"
  | "it-tech"
  | "science"
  | "health"
  | "sports"
  | "politics-world";

export type FeedCategoryId = Exclude<CategoryId, "all">;

export type TimeFilter = "all" | "today" | "24h";

export type UsedDisplayMode = "dim" | "hide";

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  originalUrl: string;
  isResolved: boolean;
  source: string;
  category: FeedCategoryId;
  publishedAt: string; // ISO string
  thumbnail: string | null;
}

export interface FeedStatus {
  id: string;
  name: string;
  category: FeedCategoryId;
  ok: boolean;
  itemCount: number;
  error?: string;
}

export interface NewsApiResponse {
  articles: NewsArticle[];
  cached: boolean;
  fetchedAt: string;
  cacheExpiresAt: string;
  totalBeforeDedup: number;
  duplicatesRemoved: number;
  feedStatuses: FeedStatus[];
}
