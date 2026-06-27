/** Free voices supported by the StreamElements TTS endpoint (proxied server-side). */
export const VOICES = [
  "Brian",
  "Amy",
  "Emma",
  "Joey",
  "Matthew",
  "Joanna",
  "Salli",
  "Russell",
  "Nicole",
] as const;

export type Voice = (typeof VOICES)[number];

/** URL of our TTS proxy for a given line of narration. */
export function ttsUrl(text: string, voice: string): string {
  const params = new URLSearchParams({ text, voice });
  return `/api/tts?${params.toString()}`;
}

/** Rough spoken length (seconds) from word count — used before audio loads. */
export function estimateDuration(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const seconds = (words / 2.6) + 0.6; // ~155 wpm + a little padding
  return Math.max(2, Math.min(15, Number(seconds.toFixed(2))));
}

/** Fetch + decode a narration line into an AudioBuffer for muxing on export. */
export async function fetchAudioBuffer(
  ctx: AudioContext,
  text: string,
  voice: string
): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(ttsUrl(text, voice));
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return await ctx.decodeAudioData(arr);
  } catch {
    return null;
  }
}
