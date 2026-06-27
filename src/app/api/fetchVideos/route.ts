import { NextResponse } from "next/server";
import type { PexelsVideoResult } from "@/lib/types";

export const runtime = "nodejs";

/** Pick the portrait-ish video file closest to a vertical short. */
function pickFile(video: {
  video_files?: Array<{ link: string; width?: number; height?: number; quality?: string }>;
}): string | null {
  const files = video?.video_files ?? [];
  if (files.length === 0) return null;
  const scored = [...files].sort((a, b) => {
    const av = (a.height ?? 0) >= (a.width ?? 0) ? 1 : 0;
    const bv = (b.height ?? 0) >= (b.width ?? 0) ? 1 : 0;
    if (av !== bv) return bv - av; // prefer portrait
    // then prefer ~1080p, not gigantic
    const target = 1080;
    return Math.abs((a.height ?? 0) - target) - Math.abs((b.height ?? 0) - target);
  });
  return scored[0]?.link ?? null;
}

async function searchPexels(keyword: string, key: string): Promise<string | null> {
  try {
    const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(
      keyword
    )}&orientation=portrait&per_page=3`;
    const res = await fetch(url, { headers: { Authorization: key } });
    if (!res.ok) return null;
    const data = await res.json();
    const videos = data?.videos ?? [];
    for (const v of videos) {
      const link = pickFile(v);
      if (link) return link;
    }
    return null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  let keywords: string[] = [];
  try {
    const body = await req.json();
    if (Array.isArray(body?.keywords)) keywords = body.keywords.map(String);
  } catch {
    /* ignore */
  }

  const key = process.env.PEXELS_API_KEY;
  // No key → return nulls so the client uses gradient backgrounds.
  if (!key) {
    const videos: PexelsVideoResult[] = keywords.map((k) => ({ keyword: k, url: null }));
    return NextResponse.json({ videos, source: "fallback" });
  }

  const videos: PexelsVideoResult[] = await Promise.all(
    keywords.map(async (keyword) => ({
      keyword,
      url: await searchPexels(keyword, key),
    }))
  );
  return NextResponse.json({ videos, source: "pexels" });
}
