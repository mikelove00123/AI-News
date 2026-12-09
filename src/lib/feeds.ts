import { FeedCategoryId } from "@/types/news";

export interface FeedConfig {
  id: string;
  name: string;
  url: string;
  category: FeedCategoryId;
  isGoogleNews?: boolean;
  priority: number; // Higher priority wins during deduplication (direct sources > Google News)
}

export const CATEGORY_META: Record<
  FeedCategoryId | "all",
  { label: string; labelTh: string; description: string }
> = {
  all: {
    label: "All News",
    labelTh: "ข่าวทั้งหมด",
    description: "รวมข่าวเด่นทุกหมวดหมู่จากแหล่งข่าวไทยและต่างประเทศ",
  },
  trending: {
    label: "Trending",
    labelTh: "มาแรง",
    description: "ข่าวเด่นประเด็นร้อนที่กำลังเป็นกระแส",
  },
  thailand: {
    label: "Thailand",
    labelTh: "ข่าวเด่นในไทย",
    description: "ข่าวสังคม เหตุการณ์สำคัญ และประเด็นเด่นในประเทศไทย",
  },
  finance: {
    label: "Finance",
    labelTh: "การเงิน",
    description: "ข่าวเศรษฐกิจ หุ้น ทองคำ การลงทุน และธุรกิจ",
  },
  "it-tech": {
    label: "IT & Tech",
    labelTh: "ไอทีและเทคโนโลยี",
    description: "ข่าวเทคโนโลยี AI, Gadget และวงการไอที",
  },
  science: {
    label: "Science",
    labelTh: "วิทยาศาสตร์",
    description: "ข่าวอวกาศ การค้นพบใหม่ และวิทยาศาสตร์รอบโลก",
  },
  health: {
    label: "Health",
    labelTh: "สุขภาพ",
    description: "ข่าวการแพทย์ สุขภาพ โรคภัย และการดูแลตัวเอง",
  },
  sports: {
    label: "Sports",
    labelTh: "กีฬา",
    description: "ข่าวกีฬาไทยและต่างประเทศ ผลบอล และทัวร์นาเมนต์สำคัญ",
  },
  "politics-world": {
    label: "Politics & World",
    labelTh: "การเมืองและข่าวโลก",
    description: "ข่าวการเมืองไทยและสถานการณ์สำคัญรอบโลก",
  },
};

export const RSS_FEEDS: FeedConfig[] = [
  // Trending
  {
    id: "thairath-top",
    name: "Thairath",
    url: "https://www.thairath.co.th/rss/news",
    category: "trending",
    priority: 4,
  },
  {
    id: "the-standard",
    name: "THE STANDARD",
    url: "https://thestandard.co/feed/",
    category: "trending",
    priority: 4,
  },
  {
    id: "google-news-th-top",
    name: "Google News Thai",
    url: "https://news.google.com/rss?hl=th&gl=TH&ceid=TH:th",
    category: "trending",
    isGoogleNews: true,
    priority: 1,
  },

  // Thailand Local
  {
    id: "matichon",
    name: "Matichon",
    url: "https://www.matichon.co.th/feed",
    category: "thailand",
    priority: 4,
  },
  {
    id: "google-news-th-nation",
    name: "Google News Thai (Thailand)",
    url: "https://news.google.com/rss/headlines/section/topic/NATION?hl=th&gl=TH&ceid=TH:th",
    category: "thailand",
    isGoogleNews: true,
    priority: 1,
  },

  // Finance & Business
  {
    id: "prachachat",
    name: "Prachachat",
    url: "https://www.prachachat.net/feed",
    category: "finance",
    priority: 4,
  },
  {
    id: "google-news-th-business",
    name: "Google News Thai (Finance)",
    url: "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=th&gl=TH&ceid=TH:th",
    category: "finance",
    isGoogleNews: true,
    priority: 1,
  },

  // IT & Tech
  {
    id: "blognone",
    name: "Blognone",
    url: "https://www.blognone.com/atom.xml",
    category: "it-tech",
    priority: 4,
  },
  {
    id: "beartai",
    name: "BT beartai",
    url: "https://www.beartai.com/feed",
    category: "it-tech",
    priority: 4,
  },
  {
    id: "google-news-th-tech",
    name: "Google News Thai (Tech)",
    url: "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=th&gl=TH&ceid=TH:th",
    category: "it-tech",
    isGoogleNews: true,
    priority: 1,
  },

  // Science
  {
    id: "google-news-th-science",
    name: "Google News Thai (Science)",
    url: "https://news.google.com/rss/headlines/section/topic/SCIENCE?hl=th&gl=TH&ceid=TH:th",
    category: "science",
    isGoogleNews: true,
    priority: 2,
  },

  // Health
  {
    id: "hfocus",
    name: "Hfocus",
    url: "https://www.hfocus.org/rss.xml",
    category: "health",
    priority: 4,
  },
  {
    id: "google-news-th-health",
    name: "Google News Thai (Health)",
    url: "https://news.google.com/rss/headlines/section/topic/HEALTH?hl=th&gl=TH&ceid=TH:th",
    category: "health",
    isGoogleNews: true,
    priority: 1,
  },

  // Sports
  {
    id: "thairath-sport",
    name: "Thairath Sport",
    url: "https://www.thairath.co.th/rss/sport",
    category: "sports",
    priority: 4,
  },
  {
    id: "google-news-th-sports",
    name: "Google News Thai (Sports)",
    url: "https://news.google.com/rss/headlines/section/topic/SPORTS?hl=th&gl=TH&ceid=TH:th",
    category: "sports",
    isGoogleNews: true,
    priority: 1,
  },

  // Politics & World
  {
    id: "bbc-thai",
    name: "BBC Thai",
    url: "https://feeds.bbci.co.uk/thai/rss.xml",
    category: "politics-world",
    priority: 4,
  },
  {
    id: "voa-thai",
    name: "VOA Thai",
    url: "https://news.google.com/rss/search?q=site:voathai.com&hl=th&gl=TH&ceid=TH:th",
    category: "politics-world",
    isGoogleNews: true,
    priority: 3,
  },
  {
    id: "google-news-th-world",
    name: "Google News Thai (World)",
    url: "https://news.google.com/rss/headlines/section/topic/WORLD?hl=th&gl=TH&ceid=TH:th",
    category: "politics-world",
    isGoogleNews: true,
    priority: 1,
  },
];
