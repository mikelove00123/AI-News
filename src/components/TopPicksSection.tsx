"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ClipboardList,
  ExternalLink,
  Flame,
  Link2,
  Sparkles,
} from "lucide-react";
import { NewsArticle, TopPickArticle } from "@/types/news";

interface TopPicksSectionProps {
  picks: TopPickArticle[];
  usedIds: Set<string>;
  onToggleUsed: (id: string) => void;
  onCopyLink: (article: NewsArticle) => void;
  onCopyAll: (article: NewsArticle) => void;
}

export function TopPicksSection({
  picks,
  usedIds,
  onToggleUsed,
  onCopyLink,
  onCopyAll,
}: TopPicksSectionProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (picks.length === 0) return null;

  const triggerCopy = (
    key: string,
    fn: (article: NewsArticle) => void,
    article: NewsArticle
  ) => {
    fn(article);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  };

  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/70 shadow-sm dark:border-indigo-500/30 dark:from-indigo-950/40 dark:via-slate-900 dark:to-violet-950/30 dark:shadow-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100/80 px-4 py-3.5 sm:px-5 dark:border-indigo-500/20">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-rose-600 text-white shadow-sm">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                Top 5 ข่าวทำคลิปวันนี้
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
                <Sparkles className="h-3 w-3" />
                Auto Engagement Pick
              </span>
            </div>
            <p className="text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
              คัดอัตโนมัติจากกระแสข่าวที่หลายสำนักเล่นพร้อมกัน ความสดใหม่ และแรงดึงดูดยอดเอนเกจเมนต์
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <span>{collapsed ? "แสดง Top 5" : "ซ่อนชั่วคราว"}</span>
          {collapsed ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Top 5 Cards */}
      {!collapsed && (
        <div className="grid grid-cols-1 gap-3 p-4 sm:p-5 md:grid-cols-2 lg:grid-cols-5">
          {picks.map(({ article, rank, engagementScore, reasons }) => {
            const isUsed = usedIds.has(article.id);
            const linkKey = `top-link-${article.id}`;
            const allKey = `top-all-${article.id}`;

            return (
              <div
                key={article.id}
                className={`flex flex-col rounded-xl border bg-white p-3.5 transition-all dark:bg-slate-900/95 ${
                  isUsed
                    ? "border-slate-200/70 opacity-55 dark:border-slate-800"
                    : rank === 1
                    ? "border-amber-300/90 shadow-sm ring-1 ring-amber-400/30 dark:border-amber-500/50 dark:ring-amber-500/20"
                    : "border-slate-200/90 shadow-xs hover:border-indigo-300 dark:border-slate-800 dark:hover:border-indigo-500/40"
                }`}
              >
                {/* Rank & Engagement Score */}
                <div className="mb-2 flex items-center justify-between gap-1.5">
                  <span
                    className={`inline-flex h-6 items-center rounded-lg px-2 text-xs font-extrabold ${
                      rank === 1
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                        : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    #{rank}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                    title="Engagement Potential Score (0-100)"
                  >
                    <Flame className="h-3 w-3" />
                    {engagementScore}
                  </span>
                </div>

                {/* Source */}
                <div className="mb-1 truncate text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {article.source}
                </div>

                {/* Headline */}
                <h3 className="mb-2 line-clamp-3 flex-1 text-[13px] leading-snug font-bold text-slate-900 dark:text-slate-100">
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
                  >
                    {article.title}
                  </a>
                </h3>

                {/* Engagement Reason Badges */}
                <div className="mb-3 flex flex-wrap gap-1">
                  {reasons.map((reason) => (
                    <span
                      key={reason}
                      className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {reason}
                    </span>
                  ))}
                </div>

                {/* Compact Action Row */}
                <div className="mt-auto flex items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => triggerCopy(linkKey, onCopyLink, article)}
                    title="Copy Link"
                    className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                      copiedKey === linkKey
                        ? "bg-emerald-600 text-white"
                        : "bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                    }`}
                  >
                    {copiedKey === linkKey ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Link2 className="h-3 w-3" />
                    )}
                    <span>{copiedKey === linkKey ? "Copied" : "Link"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerCopy(allKey, onCopyAll, article)}
                    title="Copy All (Headline + Summary + URL)"
                    className={`inline-flex items-center justify-center rounded-lg border p-1.5 transition-colors ${
                      copiedKey === allKey
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {copiedKey === allKey ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <ClipboardList className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Read Original"
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={() => onToggleUsed(article.id)}
                    title={isUsed ? "Unmark Used" : "Mark as Used"}
                    aria-pressed={isUsed}
                    className={`inline-flex items-center justify-center rounded-lg border p-1.5 transition-colors ${
                      isUsed
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
                    }`}
                  >
                    {isUsed ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Circle className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
