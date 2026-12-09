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
  buzzCount?: number; // Number of feeds/sources covering this story
  inTrendingFeed?: boolean; // Appeared in Google News Top / Trending feeds
}

export interface TopPickArticle {
  article: NewsArticle;
  rank: number;
  engagementScore: number; // 0 - 100
  reasons: string[]; // Short Thai badges explaining why it scored high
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
  topPicks: TopPickArticle[];
  cached: boolean;
  fetchedAt: string;
  cacheExpiresAt: string;
  totalBeforeDedup: number;
  duplicatesRemoved: number;
  feedStatuses: FeedStatus[];
}
