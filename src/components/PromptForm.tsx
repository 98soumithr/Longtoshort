"use client";

import { useState } from "react";

const EXAMPLES = [
  "5 mind-blowing facts about the deep ocean",
  "Why the Roman Empire actually fell",
  "A 30-second guide to brewing better coffee",
  "How black holes bend time, explained simply",
];

export default function PromptForm({
  busy,
  statusText,
  error,
  onSubmit,
}: {
  busy: boolean;
  statusText: string;
  error: string;
  onSubmit: (prompt: string) => void;
}) {
  const [prompt, setPrompt] = useState("");

  function submit() {
    const p = prompt.trim();
    if (p && !busy) onSubmit(p);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 py-16">
      <div className="mb-3 text-sm font-semibold tracking-widest text-accent">
        PROMPT&nbsp;2&nbsp;SHORTS
      </div>
      <h1 className="text-center text-4xl font-extrabold leading-tight sm:text-5xl">
        Turn a prompt into a{" "}
        <span className="bg-gradient-to-r from-accent to-accent2 bg-clip-text text-transparent">
          real short video
        </span>
      </h1>
      <p className="mt-4 max-w-xl text-center text-base text-white/60">
        Script, voice-over, captions and clips — generated, editable, and
        exported to a downloadable MP4-style video. No API keys required.
      </p>

      <div className="mt-10 w-full rounded-2xl border border-white/10 bg-panel/70 p-4 shadow-2xl backdrop-blur">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
          }}
          placeholder="Describe the video you want to make…"
          rows={3}
          disabled={busy}
          className="w-full resize-none bg-transparent px-2 py-2 text-lg outline-none placeholder:text-white/30"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xs text-white/40">⌘ / Ctrl + Enter</span>
          <button
            onClick={submit}
            disabled={busy || !prompt.trim()}
            className="rounded-xl bg-gradient-to-r from-accent to-accent2 px-6 py-3 font-semibold text-white transition enabled:hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? statusText || "Working…" : "Generate video →"}
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-lg border border-red-400/30 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            disabled={busy}
            onClick={() => setPrompt(ex)}
            className="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm text-white/70 transition hover:border-accent/50 hover:text-white disabled:opacity-40"
          >
            {ex}
          </button>
        ))}
      </div>
    </main>
  );
}
