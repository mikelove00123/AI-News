"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  Clock,
  Cpu,
  ExternalLink,
  Flame,
  Globe,
  Link2,
  Trophy,
} from "lucide-react";
import { FeedCategoryId, NewsArticle } from "@/types/news";

interface NewsCardProps {
  article: NewsArticle;
  isUsed: boolean;
  onToggleUsed: (id: string) => void;
  onCopyLink: (article: NewsArticle) => void;
  onCopyAll: (article: NewsArticle) => void;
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
    badge: "bg-rose-50 text-rose-700 ring-rose-600/20",
    gradient: "from-rose-500/15 via-orange-400/10 to-amber-500/15",
    label: "Trending",
    Icon: Flame,
  },
  "it-tech": {
    badge: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
    gradient: "from-indigo-500/15 via-sky-400/10 to-cyan-500/15",
    label: "IT & Tech",
    Icon: Cpu,
  },
  sports: {
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    gradient: "from-emerald-500/15 via-teal-400/10 to-lime-500/15",
    label: "Sports",
    Icon: Trophy,
  },
  "politics-world": {
    badge: "bg-amber-50 text-amber-800 ring-amber-600/20",
    gradient: "from-amber-500/15 via-yellow-400/10 to-orange-500/15",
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
}: NewsCardProps) {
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
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-200 ${
        isUsed
          ? "border-slate-200/80 opacity-55 grayscale-[35%] hover:opacity-85"
          : "border-slate-200/90 shadow-sm hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md hover:shadow-slate-200/60"
      }`}
    >
      {/* Thumbnail */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100">
        {article.thumbnail && !imgError ? (
          <img
            src={article.thumbnail}
            alt={article.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${catStyle.gradient} p-4 text-slate-500`}
          >
            <CategoryIcon className="mb-2 h-8 w-8 opacity-60" />
            <span className="text-xs font-medium tracking-wide uppercase opacity-70">
              {article.source}
            </span>
          </div>
        )}

        {/* Top badges */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 backdrop-blur-md ${catStyle.badge} bg-white/90`}
          >
            <CategoryIcon className="h-3 w-3" />
            {catStyle.label}
          </span>
        </div>

        {/* Used badge */}
        {isUsed && (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 backdrop-blur-md">
            <CheckCircle2 className="h-3 w-3" />
            Used
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {/* Source & Publish Time */}
        <div className="mb-2.5 flex items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-semibold text-slate-700">
              {article.source}
            </span>
            {domain && domain !== "news.google.com" && (
              <span
                className="hidden truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 sm:inline-block"
                title={`Direct destination URL: ${article.url}`}
              >
                {domain}
              </span>
            )}
          </div>
          <time
            dateTime={article.publishedAt}
            title={formatFullDateThai(article.publishedAt)}
            className="inline-flex shrink-0 items-center gap-1 text-slate-500"
          >
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {formatRelativeTimeThai(article.publishedAt)}
          </time>
        </div>

        {/* Headline */}
        <h2 className="mb-2 line-clamp-2 text-[16px] leading-snug font-bold text-slate-900 transition-colors group-hover:text-indigo-700">
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="focus:outline-none focus:underline"
          >
            {article.title}
          </a>
        </h2>

        {/* 1-2 line summary */}
        <p className="mb-4 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
          {article.summary}
        </p>

        {/* Action Buttons */}
        <div className="mt-auto grid grid-cols-2 gap-2 border-t border-slate-100 pt-3.5">
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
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
                : "bg-indigo-600 text-white hover:bg-indigo-700"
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
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/70 hover:text-indigo-700"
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
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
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
