"use client";

import { useState } from "react";
import {
  Atom,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  Clock,
  Cpu,
  ExternalLink,
  Flame,
  Globe,
  HeartPulse,
  Link2,
  MapPin,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { FeedCategoryId, NewsArticle } from "@/types/news";

interface NewsCardProps {
  article: NewsArticle;
  isUsed: boolean;
  onToggleUsed: (id: string) => void;
  onCopyLink: (article: NewsArticle) => void;
  onCopyAll: (article: NewsArticle) => void;
  onSelectSource?: (source: string) => void;
}

const CATEGORY_STYLES: Record<
  FeedCategoryId,
  {
    badge: string;
    gradient: string;
    label: string;
    Icon: typeof Flame;
  }
> = {
  trending: {
    badge:
      "bg-white/90 text-rose-700 ring-rose-600/20 dark:bg-slate-900/85 dark:text-rose-300 dark:ring-rose-400/30",
    gradient:
      "from-rose-500/15 via-orange-400/10 to-amber-500/15 dark:from-rose-500/20 dark:via-orange-500/10 dark:to-amber-500/20",
    label: "Trending",
    Icon: Flame,
  },
  thailand: {
    badge:
      "bg-white/90 text-sky-700 ring-sky-600/20 dark:bg-slate-900/85 dark:text-sky-300 dark:ring-sky-400/30",
    gradient:
      "from-sky-500/15 via-blue-400/10 to-indigo-500/15 dark:from-sky-500/20 dark:via-blue-500/10 dark:to-indigo-500/20",
    label: "Thailand",
    Icon: MapPin,
  },
  finance: {
    badge:
      "bg-white/90 text-teal-700 ring-teal-600/20 dark:bg-slate-900/85 dark:text-teal-300 dark:ring-teal-400/30",
    gradient:
      "from-teal-500/15 via-emerald-400/10 to-cyan-500/15 dark:from-teal-500/20 dark:via-emerald-500/10 dark:to-cyan-500/20",
    label: "Finance",
    Icon: TrendingUp,
  },
  "it-tech": {
    badge:
      "bg-white/90 text-indigo-700 ring-indigo-600/20 dark:bg-slate-900/85 dark:text-indigo-300 dark:ring-indigo-400/30",
    gradient:
      "from-indigo-500/15 via-sky-400/10 to-cyan-500/15 dark:from-indigo-500/20 dark:via-sky-500/10 dark:to-cyan-500/20",
    label: "IT & Tech",
    Icon: Cpu,
  },
  science: {
    badge:
      "bg-white/90 text-violet-700 ring-violet-600/20 dark:bg-slate-900/85 dark:text-violet-300 dark:ring-violet-400/30",
    gradient:
      "from-violet-500/15 via-purple-400/10 to-fuchsia-500/15 dark:from-violet-500/20 dark:via-purple-500/10 dark:to-fuchsia-500/20",
    label: "Science",
    Icon: Atom,
  },
  health: {
    badge:
      "bg-white/90 text-pink-700 ring-pink-600/20 dark:bg-slate-900/85 dark:text-pink-300 dark:ring-pink-400/30",
    gradient:
      "from-pink-500/15 via-rose-400/10 to-red-500/15 dark:from-pink-500/20 dark:via-rose-500/10 dark:to-red-500/20",
    label: "Health",
    Icon: HeartPulse,
  },
  sports: {
    badge:
      "bg-white/90 text-emerald-700 ring-emerald-600/20 dark:bg-slate-900/85 dark:text-emerald-300 dark:ring-emerald-400/30",
    gradient:
      "from-emerald-500/15 via-teal-400/10 to-lime-500/15 dark:from-emerald-500/20 dark:via-teal-500/10 dark:to-lime-500/20",
    label: "Sports",
    Icon: Trophy,
  },
  "politics-world": {
    badge:
      "bg-white/90 text-amber-800 ring-amber-600/20 dark:bg-slate-900/85 dark:text-amber-300 dark:ring-amber-400/30",
    gradient:
      "from-amber-500/15 via-yellow-400/10 to-orange-500/15 dark:from-amber-500/20 dark:via-yellow-500/10 dark:to-orange-500/20",
    label: "Politics & World",
    Icon: Globe,
  },
};

function formatRelativeTimeThai(isoDate: string): string {
  const date = new Date(isoDate);
  const diffMs = Date.now() - date.getTime();
  if (Number.isNaN(diffMs)) return "";

  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "เมื่อสักครู่";
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ชม. ที่แล้ว`;

  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} วันที่แล้ว`;

  return date.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
}

function formatFullDateThai(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleString("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getDisplayDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function NewsCard({
  article,
  isUsed,
  onToggleUsed,
  onCopyLink,
  onCopyAll,
  onSelectSource,
}: NewsCardProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [copiedState, setCopiedState] = useState<"link" | "all" | null>(null);

  const catStyle = CATEGORY_STYLES[article.category];
  const CategoryIcon = catStyle.Icon;
  const domain = getDisplayDomain(article.url);

  const handleCopyLink = () => {
    onCopyLink(article);
    setCopiedState("link");
    setTimeout(() => setCopiedState((prev) => (prev === "link" ? null : prev)), 1500);
  };

  const handleCopyAll = () => {
    onCopyAll(article);
    setCopiedState("all");
    setTimeout(() => setCopiedState((prev) => (prev === "all" ? null : prev)), 1500);
  };

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-200 dark:bg-slate-900 ${
        isUsed
          ? "border-slate-200/80 opacity-55 grayscale-[35%] hover:opacity-85 dark:border-slate-800/80"
          : "border-slate-200/90 shadow-sm hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md hover:shadow-slate-200/60 dark:border-slate-800 dark:shadow-none dark:hover:border-indigo-500/40 dark:hover:shadow-lg dark:hover:shadow-black/30"
      }`}
    >
      {/* Thumbnail */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        {/* Always-present fallback gradient underneath so loading or blocked images never show blank/broken alt text */}
        <div
          className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${catStyle.gradient} p-4 text-slate-500 dark:text-slate-400`}
        >
          <CategoryIcon className="mb-2 h-8 w-8 opacity-60" />
          <span className="text-xs font-medium tracking-wide uppercase opacity-70">
            {article.source}
          </span>
        </div>

        {article.thumbnail && !imgError && (
          <img
            src={article.thumbnail}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            className={`absolute inset-0 h-full w-full object-cover transition-all duration-300 group-hover:scale-[1.03] ${
              imgLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        )}

        {/* Top badges */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 backdrop-blur-md ${catStyle.badge}`}
          >
            <CategoryIcon className="h-3 w-3" />
            {catStyle.label}
          </span>
        </div>

        {/* Used badge */}
        {isUsed && (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 backdrop-blur-md dark:bg-emerald-950/90 dark:ring-1 dark:ring-emerald-400/30">
            <CheckCircle2 className="h-3 w-3" />
            Used
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {/* Source & Publish Time */}
        <div className="mb-2.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex min-w-0 items-center gap-1.5">
            {onSelectSource ? (
              <button
                type="button"
                onClick={() => onSelectSource(article.source)}
                className="truncate font-semibold text-slate-700 transition-colors hover:text-indigo-600 dark:text-slate-200 dark:hover:text-indigo-400"
                title={`Filter by ${article.source}`}
              >
                {article.source}
              </button>
            ) : (
              <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                {article.source}
              </span>
            )}
            {domain && domain !== "news.google.com" && (
              <span
                className="hidden truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 sm:inline-block dark:bg-slate-800 dark:text-slate-400"
                title={`Direct destination URL: ${article.url}`}
              >
                {domain}
              </span>
            )}
          </div>
          <time
            dateTime={article.publishedAt}
            title={formatFullDateThai(article.publishedAt)}
            className="inline-flex shrink-0 items-center gap-1 text-slate-500 dark:text-slate-400"
          >
            <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
            {formatRelativeTimeThai(article.publishedAt)}
          </time>
        </div>

        {/* Headline */}
        <h2 className="mb-2 line-clamp-2 text-[16px] leading-snug font-bold text-slate-900 transition-colors group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-400">
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="focus:underline focus:outline-none"
          >
            {article.title}
          </a>
        </h2>

        {/* 1-2 line summary */}
        <p className="mb-4 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {article.summary}
        </p>

        {/* Action Buttons */}
        <div className="mt-auto grid grid-cols-2 gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Read Original
          </a>

          <button
            type="button"
            onClick={handleCopyLink}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
              copiedState === "link"
                ? "bg-emerald-600 text-white"
                : "bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
            }`}
          >
            {copiedState === "link" ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Link2 className="h-3.5 w-3.5" />
            )}
            {copiedState === "link" ? "Copied!" : "Copy Link"}
          </button>

          <button
            type="button"
            onClick={handleCopyAll}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              copiedState === "all"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
            }`}
          >
            {copiedState === "all" ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <ClipboardList className="h-3.5 w-3.5" />
            )}
            {copiedState === "all" ? "Copied All!" : "Copy All"}
          </button>

          <button
            type="button"
            onClick={() => onToggleUsed(article.id)}
            aria-pressed={isUsed}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              isUsed
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
            }`}
          >
            {isUsed ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Circle className="h-3.5 w-3.5" />
            )}
            {isUsed ? "Used" : "Mark as Used"}
          </button>
        </div>
      </div>
    </article>
  );
}
