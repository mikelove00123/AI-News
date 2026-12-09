import { NextRequest, NextResponse } from "next/server";
import { getAggregatedNews } from "@/lib/rss-service";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  try {
    const refreshParam = request.nextUrl.searchParams.get("refresh");
    const forceRefresh = refreshParam === "true" || refreshParam === "1";

    const data = await getAggregatedNews(forceRefresh);

    return NextResponse.json(data, {
      status: 200,
      headers: {
        // On serverless platforms (e.g. Vercel), CDN caches for 12 min unless Refresh is clicked
        "Cache-Control": forceRefresh
          ? "no-store, max-age=0"
          : "public, s-maxage=720, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("[API /api/news] Unexpected error:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch news feeds. Please try again.",
        articles: [],
        topPicks: [],
        cached: false,
        fetchedAt: new Date().toISOString(),
        cacheExpiresAt: new Date().toISOString(),
        totalBeforeDedup: 0,
        duplicatesRemoved: 0,
        feedStatuses: [],
      },
      { status: 500 }
    );
  }
}
