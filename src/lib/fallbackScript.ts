import type { GenerateScriptResponse } from "./types";

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "of", "to", "in", "on", "for", "with",
  "about", "how", "why", "what", "make", "create", "video", "short", "shorts",
  "tell", "me", "is", "are", "that", "this", "your", "you", "into", "from",
  "give", "explain", "describe", "show", "please", "some", "tips", "ways",
]);

/** Pull the most meaningful words from a prompt to use as a topic / keywords. */
function keywords(prompt: string, max: number): string[] {
  const words = prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    if (!seen.has(w)) {
      seen.add(w);
      out.push(w);
    }
    if (out.length >= max) break;
  }
  return out.length ? out : ["nature"];
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Build a structured 5-beat short-form script from a prompt without any LLM.
 * Splits the prompt into ideas when possible, otherwise uses a hook → points
 * → call-to-action template seeded with the prompt's topic.
 */
export function fallbackScript(prompt: string): GenerateScriptResponse {
  const clean = prompt.trim();
  const topicWords = keywords(clean, 6);
  const topic = titleCase(topicWords.slice(0, 3).join(" "));

  // Try to use the user's own sentences as scene narration when they wrote enough.
  const sentences = clean
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const t = topic.toLowerCase();
  let beats: string[];
  if (sentences.length >= 3) {
    beats = sentences.slice(0, 6);
  } else {
    beats = [
      `Ever wondered about ${t}? Let's break it down fast.`,
      `Here's the first thing you need to know about ${t}.`,
      `But it gets more interesting — this is the part most people miss.`,
      `Put it together and ${t} suddenly makes sense.`,
      `If this helped, follow for more. That's ${t} in under a minute.`,
    ];
  }

  // Prefer the topic's own words for visual search; only fall back to a
  // sentence keyword when the topic runs out.
  const scenes = beats.map((narration, i) => {
    const topicKw = topicWords[i % topicWords.length];
    const sentenceKw = keywords(narration, 1)[0];
    return {
      narration,
      caption: shorten(narration, 70),
      keyword: topicKw || sentenceKw || "abstract",
    };
  });

  return { title: topic || "Untitled Short", scenes, source: "fallback" };
}

function shorten(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max - 1).trimEnd() + "…";
}
