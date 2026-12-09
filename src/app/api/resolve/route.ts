import { NextRequest, NextResponse } from "next/server";
import { isGoogleNewsUrl, resolveGoogleNewsUrl } from "@/lib/url-resolver";

export const dynamic = "force-dynamic";
export const maxDuration = 10;

export async function GET(request: NextRequest) {
  const targetUrl = request.nextUrl.searchParams.get("url");

  if (!targetUrl || !isGoogleNewsUrl(targetUrl)) {
    return NextResponse.json(
      { url: targetUrl ?? "", isResolved: false },
      { status: 400 }
    );
  }

  const result = await resolveGoogleNewsUrl(targetUrl);
  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "public, s-maxage=3600" },
  });
}
