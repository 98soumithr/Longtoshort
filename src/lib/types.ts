export interface Scene {
  id: string;
  /** Spoken narration for this scene (fed to TTS). */
  narration: string;
  /** On-screen caption text. */
  caption: string;
  /** Search keyword used to find a background clip. */
  keyword: string;
  /** Scene length in seconds. May be auto-set from the TTS audio length. */
  duration: number;
  /** Background stock-video URL, if one was found. */
  videoUrl?: string;
  /** Two hex colors used for the animated-gradient fallback background. */
  gradient: [string, string];
}

export interface Project {
  prompt: string;
  title: string;
  scenes: Scene[];
}

/** Shape returned by POST /api/generateScript. */
export interface GenerateScriptResponse {
  title: string;
  scenes: Array<{
    narration: string;
    caption: string;
    keyword: string;
  }>;
  /** Whether a real LLM produced this, or the offline fallback. */
  source: "llm" | "fallback";
}

export interface PexelsVideoResult {
  keyword: string;
  url: string | null;
}
