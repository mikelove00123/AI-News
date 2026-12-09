import { FeedCategoryId, NewsArticle, TopPickArticle } from "@/types/news";

const HIGH_ENGAGEMENT_PATTERNS: Array<{ pattern: RegExp; label: string; weight: number }> = [
  {
    pattern: /(ราคาทอง|ทองคำ|หุ้น|คริปโต|บิตคอยน์|bitcoin|ดอกเบี้ย|เงินบาท|เศรษฐกิจ|น้ำมัน)/i,
    label: "ประเด็นการเงินร้อน",
    weight: 12,
  },
  {
    pattern: /(\bai\b|เอไอ|chatgpt|gemini|openai|iphone|apple|tesla|nvidia|google|meta|tiktok|เปิดตัว|อัปเดตใหญ่)/i,
    label: "กระแสเทค/AI",
    weight: 12,
  },
  {
    pattern: /(เตือนภัย|พายุ|แผ่นดินไหว|น้ำท่วม|มิจฉาชีพ|ด่วน|ระวัง|อันตราย|โรค|ระบาด|โควิด|ฝุ่น|pm2\.5)/i,
    label: "ข่าวเตือนภัย/ใกล้ตัว",
    weight: 13,
  },
  {
    pattern: /(ช็อก|ดราม่า|วิจารณ์|เปิดใจ|สรุป|สถิติ|อันดับ|ครั้งแรก|ประวัติศาสตร์|ทะลุ|พุ่ง|ร่วง|ทุบสถิติ)/i,
    label: "พาดหัวดึงความสนใจสูง",
    weight: 10,
  },
  {
    pattern: /(พรีเมียร์ลีก|แชมเปียนส์ลีก|ทีมชาติไทย|ฟุตบอล|ลิเวอร์พูล|แมนยู|อาร์เซนอล|โอลิมปิก|แบดมินตัน|มวย)/i,
    label: "กีฬายอดนิยม",
    weight: 9,
  },
];

interface ScoredCandidate {
  article: NewsArticle;
  rawScore: number;
  reasons: string[];
}

function scoreEngagement(article: NewsArticle, nowMs: number): ScoredCandidate {
  let score = 38; // Base score
  const reasons: string[] = [];

  // 1. Cross-source buzz (strongest proxy for real-world engagement & virality)
  const buzz = article.buzzCount ?? 1;
  if (buzz >= 3) {
    score += 30;
    reasons.push(`${buzz} สำนักเล่นพร้อมกัน`);
  } else if (buzz === 2) {
    score += 20;
    reasons.push("2 สำนักเล่นพร้อมกัน");
  }

  // 2. Appeared in Google News Top / Trending feeds (algorithmic click-engagement signal)
  if (article.inTrendingFeed || article.category === "trending") {
    score += 14;
    reasons.push("ติดกระแสยอดนิยม");
  }

  // 3. Recency & momentum (fresh stories get higher engagement on Reels/TikTok/Shorts)
  const ageHours = Math.max(
    0,
    (nowMs - new Date(article.publishedAt).getTime()) / (1000 * 60 * 60)
  );
  if (ageHours <= 3) {
    score += 16;
    reasons.push("ข่าวสดใหม่");
  } else if (ageHours <= 8) {
    score += 11;
  } else if (ageHours <= 16) {
    score += 6;
  } else if (ageHours > 24) {
    score -= 15;
  }

  // 4. High-engagement Thai viral topic & hook keywords
  const text = `${article.title} ${article.summary}`;
  let keywordBoost = 0;
  for (const item of HIGH_ENGAGEMENT_PATTERNS) {
    if (item.pattern.test(text)) {
      keywordBoost = Math.max(keywordBoost, item.weight);
      if (reasons.length < 3) {
        reasons.push(item.label);
      }
    }
  }
  score += keywordBoost;

  // Numeric hook bonus (e.g. "5 วิธี", "100 ล้าน", "30%") tends to increase CTR
  if (/\d+/.test(article.title)) {
    score += 4;
  }

  // 5. Video-production readiness (has thumbnail + clean resolved URL)
  if (article.thumbnail) {
    score += 6;
  }
  if (article.isResolved) {
    score += 4;
  }

  if (reasons.length === 0) {
    reasons.push("ข่าวเด่นประจำวัน");
  }

  return {
    article,
    rawScore: Math.min(99, Math.max(50, Math.round(score))),
    reasons: reasons.slice(0, 2),
  };
}

/**
 * Select the Top 5 highest-engagement articles for video creation today.
 * Prioritizes stories from the last 24h, ranks by engagement proxy score
 * (cross-source buzz, trending velocity, recency, viral hooks), and keeps
 * category diversity (max 2 per category) so daily content stays varied.
 */
export function selectTop5EngagementPicks(articles: NewsArticle[]): TopPickArticle[] {
  if (articles.length === 0) return [];

  const nowMs = Date.now();
  const last24h = articles.filter((a) => {
    const t = new Date(a.publishedAt).getTime();
    return !Number.isNaN(t) && nowMs - t <= 24 * 60 * 60 * 1000;
  });

  const pool = last24h.length >= 10 ? last24h : articles;
  const scored = pool
    .map((article) => scoreEngagement(article, nowMs))
    .sort((a, b) => {
      if (b.rawScore !== a.rawScore) return b.rawScore - a.rawScore;
      return (
        new Date(b.article.publishedAt).getTime() -
        new Date(a.article.publishedAt).getTime()
      );
    });

  const selected: TopPickArticle[] = [];
  const categoryCount = new Map<FeedCategoryId, number>();

  for (const candidate of scored) {
    if (selected.length >= 5) break;

    const cat = candidate.article.category;
    const count = categoryCount.get(cat) ?? 0;
    if (count >= 2) continue;

    categoryCount.set(cat, count + 1);
    selected.push({
      article: candidate.article,
      rank: selected.length + 1,
      engagementScore: candidate.rawScore,
      reasons: candidate.reasons,
    });
  }

  return selected;
}
