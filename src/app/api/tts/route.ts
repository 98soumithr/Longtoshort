import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Proxy for free StreamElements TTS. Keeps the request same-origin (so the
 * browser can decode the audio for muxing without CORS issues) and requires
 * no API key. Voice list lives in src/lib/tts.ts.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const text = (searchParams.get("text") ?? "").slice(0, 1500).trim();
  const voice = searchParams.get("voice") || "Brian";

  if (!text) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const upstream = `https://api.streamelements.com/kappa/v2/speech?voice=${encodeURIComponent(
    voice
  )}&text=${encodeURIComponent(text)}`;

  try {
    const res = await fetch(upstream);
    if (!res.ok) {
      return NextResponse.json(
        { error: `TTS upstream error (${res.status})` },
        { status: 502 }
      );
    }
    const audio = await res.arrayBuffer();
    return new NextResponse(audio, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "TTS request failed" }, { status: 502 });
  }
}
