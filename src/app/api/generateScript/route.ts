import { NextResponse } from "next/server";
import { fallbackScript } from "@/lib/fallbackScript";
import type { GenerateScriptResponse } from "@/lib/types";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `You are a short-form video scriptwriter (TikTok / Reels / YouTube Shorts).
Given a topic, produce a punchy 4-6 scene script for a vertical video under ~60 seconds.
Return ONLY valid JSON (no markdown fences) of this exact shape:
{
  "title": "string, 2-5 words",
  "scenes": [
    { "narration": "one or two spoken sentences", "caption": "a short on-screen caption (<= 8 words)", "keyword": "1-2 word visual search term for stock footage" }
  ]
}
Make scene 1 a strong hook and the last scene a call to action. Keep narration natural and conversational.`;

async function llmScript(prompt: string): Promise<GenerateScriptResponse | null> {
  const key = process.env.LLM_API_KEY;
  if (!key) return null;
  const baseUrl = (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.LLM_MODEL || "gpt-4o-mini";

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.8,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `Topic: ${prompt}` },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content: string | undefined = data?.choices?.[0]?.message?.content;
    if (!content) return null;

    const json = JSON.parse(stripFences(content));
    if (!Array.isArray(json?.scenes) || json.scenes.length === 0) return null;

    const scenes = json.scenes
      .filter((s: unknown) => s && typeof (s as { narration?: unknown }).narration === "string")
      .map((s: { narration: string; caption?: string; keyword?: string }) => ({
        narration: String(s.narration).trim(),
        caption: String(s.caption ?? s.narration).trim(),
        keyword: String(s.keyword ?? "abstract").trim(),
      }));
    if (scenes.length === 0) return null;

    return {
      title: String(json.title ?? "Untitled Short").trim(),
      scenes,
      source: "llm",
    };
  } catch {
    return null;
  }
}

function stripFences(s: string): string {
  return s
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
}

export async function POST(req: Request) {
  let prompt = "";
  try {
    const body = await req.json();
    prompt = String(body?.prompt ?? "").trim();
  } catch {
    /* ignore */
  }
  if (!prompt) {
    return NextResponse.json({ error: "A prompt is required." }, { status: 400 });
  }

  const result = (await llmScript(prompt)) ?? fallbackScript(prompt);
  return NextResponse.json(result);
}
