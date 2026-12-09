"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Atom,
  CheckCircle2,
  Clock,
  Cpu,
  Eye,
  EyeOff,
  Filter,
  Flame,
  Globe,
  HeartPulse,
  LayoutGrid,
  MapPin,
  Moon,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Sun,
  TrendingUp,
  Trophy,
  Video,
  X,
} from "lucide-react";
import {
  CategoryId,
  NewsApiResponse,
  NewsArticle,
  TimeFilter,
  UsedDisplayMode,
} from "@/types/news";
import { NewsCard } from "@/components/NewsCard";
import { TopPicksSection } from "@/components/TopPicksSection";
import { ToastContainer, ToastMessage } from "@/components/Toast";

const USED_STORAGE_KEY = "thai-news-studio:used-articles:v1";
const USED_MODE_STORAGE_KEY = "thai-news-studio:used-mode:v1";
const THEME_STORAGE_KEY = "thai-news-studio:theme:v1";

const CATEGORY_TABS: Array<{
  id: CategoryId;
  label: string;
  labelTh: string;
  Icon: typeof LayoutGrid;
}> = [
  { id: "all", label: "All", labelTh: "ทั้งหมด", Icon: LayoutGrid },
  { id: "trending", label: "Trending", labelTh: "มาแรง", Icon: Flame },
  { id: "thailand", label: "Thailand", labelTh: "ข่าวเด่นในไทย", Icon: MapPin },
  { id: "finance", label: "Finance", labelTh: "การเงิน", Icon: TrendingUp },
  { id: "it-tech", label: "IT & Tech", labelTh: "ไอที", Icon: Cpu },
  { id: "science", label: "Science", labelTh: "วิทยาศาสตร์", Icon: Atom },
  { id: "health", label: "Health", labelTh: "สุขภาพ", Icon: HeartPulse },
  { id: "sports", label: "Sports", labelTh: "กีฬา", Icon: Trophy },
  {
    id: "politics-world",
    label: "Politics & World",
    labelTh: "การเมือง & โลก",
    Icon: Globe,
  },
];

function isSameLocalDay(isoDate: string): boolean {
  const date = new Date(isoDate);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

function isWithin24Hours(isoDate: string): boolean {
  const date = new Date(isoDate).getTime();
  if (Number.isNaN(date)) return false;
  return Date.now() - date <= 24 * 60 * 60 * 1000;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function SkeletonCard() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="aspect-[16/9] w-full animate-pulse bg-slate-200/80 dark:bg-slate-800" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3.5 w-16 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="space-y-2">
          <div className="h-4 w-full animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-4/5 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="space-y-1.5">
          <div className="h-3 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-3 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <div className="h-8 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          <div className="h-8 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" />
          <div className="h-8 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          <div className="h-8 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
    </div>
  );
}

export function NewsDashboard() {
  const [data, setData] = useState<NewsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeCategory, setActiveCategory] = useState<CategoryId>("all");
  const [selectedSource, setSelectedSource] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [usedIds, setUsedIds] = useState<Set<string>>(new Set());
  const [usedDisplayMode, setUsedDisplayMode] = useState<UsedDisplayMode>("dim");
  const [showFeedStatus, setShowFeedStatus] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(1);

  const pushToast = useCallback(
    (text: string, variant: "success" | "info" = "success") => {
      const id = toastIdRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, text, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2400);
    },
    []
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync theme state & persisted preferences from DOM/localStorage
  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));

    try {
      const rawIds = localStorage.getItem(USED_STORAGE_KEY);
      if (rawIds) {
        const parsed = JSON.parse(rawIds);
        if (Array.isArray(parsed)) {
          setUsedIds(new Set(parsed.filter((v) => typeof v === "string")));
        }
      }
      const rawMode = localStorage.getItem(USED_MODE_STORAGE_KEY);
      if (rawMode === "dim" || rawMode === "hide") {
        setUsedDisplayMode(rawMode);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const fetchNews = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const endpoint = forceRefresh ? "/api/news?refresh=true" : "/api/news";
        const res = await fetch(endpoint, { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`Server responded with ${res.status}`);
        }
        const json: NewsApiResponse = await res.json();
        setData(json);
        if (forceRefresh) {
          pushToast(
            `Updated ${json.articles.length} articles (${json.duplicatesRemoved} duplicates removed)`,
            "success"
          );
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to load news feeds";
        setError(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    fetchNews(false);
  }, [fetchNews]);

  const toggleUsed = useCallback(
    (id: string) => {
      setUsedIds((prev) => {
        const next = new Set(prev);
        const nowUsed = !next.has(id);
        if (nowUsed) {
          next.add(id);
        } else {
          next.delete(id);
        }
        try {
          localStorage.setItem(USED_STORAGE_KEY, JSON.stringify(Array.from(next)));
        } catch {
          // Ignore storage quota errors
        }
        pushToast(
          nowUsed ? "Marked as used for video" : "Unmarked article",
          "info"
        );
        return next;
      });
    },
    [pushToast]
  );

  const toggleUsedDisplayMode = useCallback(() => {
    setUsedDisplayMode((prev) => {
      const next: UsedDisplayMode = prev === "dim" ? "hide" : "dim";
      try {
        localStorage.setItem(USED_MODE_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const clearAllUsed = useCallback(() => {
    setUsedIds(new Set());
    try {
      localStorage.removeItem(USED_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    pushToast("Cleared all used markers", "info");
  }, [pushToast]);

  const resolveArticleUrlIfNeeded = useCallback(
    async (article: NewsArticle): Promise<string> => {
      if (article.isResolved) return article.url;
      try {
        const res = await fetch(
          `/api/resolve?url=${encodeURIComponent(article.url)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const resolved: { url: string; isResolved: boolean } = await res.json();
          if (resolved.isResolved && resolved.url) {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    articles: prev.articles.map((a) =>
                      a.id === article.id
                        ? { ...a, url: resolved.url, isResolved: true }
                        : a
                    ),
                  }
                : prev
            );
            return resolved.url;
          }
        }
      } catch {
        // Fall back to existing URL
      }
      return article.url;
    },
    []
  );

  const handleCopyLink = useCallback(
    async (article: NewsArticle) => {
      const targetUrl = await resolveArticleUrlIfNeeded(article);
      const ok = await copyTextToClipboard(targetUrl);
      pushToast(ok ? "Link copied!" : "Failed to copy link", ok ? "success" : "info");
    },
    [pushToast, resolveArticleUrlIfNeeded]
  );

  const handleCopyAll = useCallback(
    async (article: NewsArticle) => {
      const targetUrl = await resolveArticleUrlIfNeeded(article);
      const payload = `${article.title}\n\n${article.summary}\n\nSource: ${article.source}\nURL: ${targetUrl}`;
      const ok = await copyTextToClipboard(payload);
      pushToast(
        ok ? "Copied headline, summary & link!" : "Failed to copy content",
        ok ? "success" : "info"
      );
    },
    [pushToast, resolveArticleUrlIfNeeded]
  );

  const handleSelectSourceFromCard = useCallback(
    (source: string) => {
      setSelectedSource((prev) => (prev === source ? "all" : source));
      pushToast(`Filtered by source: ${source}`, "info");
    },
    [pushToast]
  );

  const articles = data?.articles ?? [];

  // Count articles per category (before search/source/hide-used so tabs stay informative)
  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryId, number> = {
      all: articles.length,
      trending: 0,
      thailand: 0,
      finance: 0,
      "it-tech": 0,
      science: 0,
      health: 0,
      sports: 0,
      "politics-world": 0,
    };
    for (const a of articles) {
      counts[a.category]++;
    }
    return counts;
  }, [articles]);

  // Build available sources list (scoped to active category, sorted by count desc)
  const availableSources = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of articles) {
      if (activeCategory !== "all" && a.category !== activeCategory) continue;
      map.set(a.source, (map.get(a.source) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [articles, activeCategory]);

  // Reset source filter if switching to a category that doesn't contain the selected source
  useEffect(() => {
    if (
      selectedSource !== "all" &&
      !availableSources.some((s) => s.name === selectedSource)
    ) {
      setSelectedSource("all");
    }
  }, [availableSources, selectedSource]);

  const filteredArticles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return articles.filter((article) => {
      if (activeCategory !== "all" && article.category !== activeCategory) {
        return false;
      }

      if (selectedSource !== "all" && article.source !== selectedSource) {
        return false;
      }

      if (usedDisplayMode === "hide" && usedIds.has(article.id)) {
        return false;
      }

      if (timeFilter === "today" && !isSameLocalDay(article.publishedAt)) {
        return false;
      }

      if (timeFilter === "24h" && !isWithin24Hours(article.publishedAt)) {
        return false;
      }

      if (query) {
        const haystack = `${article.title} ${article.summary} ${article.source}`.toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [
    articles,
    activeCategory,
    selectedSource,
    usedDisplayMode,
    usedIds,
    timeFilter,
    searchQuery,
  ]);

  const usedCountInCurrentFeed = useMemo(
    () => articles.filter((a) => usedIds.has(a.id)).length,
    [articles, usedIds]
  );

  const healthyFeedCount = useMemo(
    () => (data?.feedStatuses ?? []).filter((f) => f.ok).length,
    [data]
  );

  const totalFeedCount = data?.feedStatuses.length ?? 0;

  const formattedUpdatedTime = useMemo(() => {
    if (!data?.fetchedAt) return "";
    return new Date(data.fetchedAt).toLocaleTimeString("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [data?.fetchedAt]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md transition-colors dark:border-slate-800/80 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-[1800px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-600/25">
              <Video className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                  ThaiNews Studio
                </h1>
                <span className="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 sm:inline-block dark:bg-indigo-500/15 dark:text-indigo-300">
                  Video Workflow
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ข่าวโลกและไทยอัปเดตสด • แปลงลิงก์ Google News อัตโนมัติ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Feed status button */}
            {data && (
              <button
                type="button"
                onClick={() => setShowFeedStatus((prev) => !prev)}
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 md:inline-flex dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Click to inspect RSS feed health"
              >
                <Radio
                  className={`h-3.5 w-3.5 ${
                    healthyFeedCount === totalFeedCount
                      ? "text-emerald-500"
                      : "text-amber-500"
                  }`}
                />
                <span>
                  {healthyFeedCount}/{totalFeedCount} Feeds
                </span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span>
                  {data.cached ? "Cached" : "Fresh"} {formattedUpdatedTime}
                </span>
              </button>
            )}

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700 dark:hover:text-amber-200"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => fetchNews(true)}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4 sm:text-sm dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>
        </div>

        {/* Optional Feed Health Drawer */}
        {showFeedStatus && data && (
          <div className="border-t border-slate-200/80 bg-slate-50/95 px-4 py-3 sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/95">
            <div className="mx-auto w-full max-w-[1800px]">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  RSS Feed Status ({data.articles.length} unique articles,{" "}
                  {data.duplicatesRemoved} duplicates filtered)
                </span>
                <button
                  type="button"
                  onClick={() => setShowFeedStatus(false)}
                  className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {data.feedStatuses.map((feed) => (
                  <div
                    key={feed.id}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                      feed.ok
                        ? "border-emerald-200/80 bg-white text-slate-700 dark:border-emerald-500/25 dark:bg-slate-800/80 dark:text-slate-200"
                        : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                    }`}
                    title={feed.error ?? `${feed.itemCount} items fetched`}
                  >
                    <span className="truncate font-medium">{feed.name}</span>
                    <span className="ml-2 shrink-0 font-semibold">
                      {feed.ok ? `${feed.itemCount}` : "Failed"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1800px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Top 5 Daily Engagement Picks */}
        {!loading && data?.topPicks && data.topPicks.length > 0 && (
          <TopPicksSection
            picks={data.topPicks}
            usedIds={usedIds}
            onToggleUsed={toggleUsed}
            onCopyLink={handleCopyLink}
            onCopyAll={handleCopyAll}
          />
        )}

        {/* Category Tabs (wrap cleanly so every category is always visible without clipping) */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          {CATEGORY_TABS.map(({ id, label, labelTh, Icon }) => {
            const isActive = activeCategory === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveCategory(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25 dark:bg-indigo-500"
                    : "border border-slate-200/90 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
                <span
                  className={`hidden text-xs font-normal sm:inline ${
                    isActive
                      ? "text-indigo-100"
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {labelTh}
                </span>
                <span
                  className={`ml-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {categoryCounts[id]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Filter Toolbar */}
        <section className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
          {/* Keyword Search */}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาข่าวด้วยคีย์เวิร์ด, แหล่งข่าว (เช่น AI, ฟุตบอล, BBC, Thairath)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:bg-slate-800 dark:focus:ring-indigo-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Source Filter Dropdown */}
            <div className="relative inline-flex items-center">
              <Filter className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              <select
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                aria-label="Filter by news source"
                style={{ WebkitAppearance: "none", appearance: "none" }}
                className={`max-w-[200px] cursor-pointer appearance-none rounded-xl border py-2 pr-7 pl-8 text-xs font-semibold transition-colors focus:border-indigo-400 focus:outline-none ${
                  selectedSource !== "all"
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/80"
                }`}
              >
                <option value="all">
                  All Sources ({availableSources.length})
                </option>
                {availableSources.map((src) => (
                  <option key={src.name} value={src.name}>
                    {src.name} ({src.count})
                  </option>
                ))}
              </select>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 text-[10px] text-slate-400 dark:text-slate-500"
              >
                ▾
              </span>
            </div>

            {/* Time Filter */}
            <div
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/80"
              role="group"
              aria-label="Time filter"
            >
              {(
                [
                  { id: "all", label: "All Time" },
                  { id: "today", label: "Today" },
                  { id: "24h", label: "Last 24h" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTimeFilter(item.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    timeFilter === item.id
                      ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-700 dark:text-indigo-300"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {item.id !== "all" && <Clock className="h-3 w-3" />}
                  {item.label}
                </button>
              ))}
            </div>

            {/* Dim / Hide Used Toggle */}
            <button
              type="button"
              onClick={toggleUsedDisplayMode}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/80"
              title="Switch between dimming or hiding articles marked as used"
            >
              {usedDisplayMode === "hide" ? (
                <EyeOff className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <Eye className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              )}
              <span>
                {usedDisplayMode === "hide" ? "Hiding Used" : "Dimming Used"}
              </span>
              {usedCountInCurrentFeed > 0 && (
                <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                  {usedCountInCurrentFeed}
                </span>
              )}
            </button>

            {usedIds.size > 0 && (
              <button
                type="button"
                onClick={clearAllUsed}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                title="Reset all 'Mark as Used' items"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset Used</span>
              </button>
            )}
          </div>
        </section>

        {/* Error Banner */}
        {error && (
          <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 sm:flex-row sm:items-center dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>Could not load news feeds: {error}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchNews(true)}
              className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Results Meta Line */}
        {!loading && data && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <p>
                Showing{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {filteredArticles.length}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {articles.length}
                </span>{" "}
                articles
                {searchQuery && (
                  <>
                    {" "}
                    matching{" "}
                    <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                      &ldquo;{searchQuery}&rdquo;
                    </span>
                  </>
                )}
              </p>
              {selectedSource !== "all" && (
                <button
                  type="button"
                  onClick={() => setSelectedSource("all")}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-300 dark:hover:bg-indigo-500/30"
                >
                  <span>Source: {selectedSource}</span>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              {formattedUpdatedTime && (
                <span className="inline-flex items-center gap-1 text-slate-500 md:hidden dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5" />
                  {formattedUpdatedTime}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {usedCountInCurrentFeed} marked as used
              </span>
            </div>
          </div>
        )}

        {/* Loading Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
        ) : filteredArticles.length === 0 ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
            <Search className="mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
            <h3 className="mb-1 text-base font-bold text-slate-800 dark:text-slate-100">
              No matching news articles
            </h3>
            <p className="mb-5 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Try adjusting your search keyword, source filter, time filter, or
              switching between Dimming/Hiding used articles.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedSource("all");
                setTimeFilter("all");
                setActiveCategory("all");
                if (usedDisplayMode === "hide") setUsedDisplayMode("dim");
              }}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          /* News Card Grid */
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {filteredArticles.map((article) => (
              <NewsCard
                key={article.id}
                article={article}
                isUsed={usedIds.has(article.id)}
                onToggleUsed={toggleUsed}
                onCopyLink={handleCopyLink}
                onCopyAll={handleCopyAll}
                onSelectSource={handleSelectSourceFromCard}
              />
            ))}
          </div>
        )}
      </main>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
