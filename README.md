# Prompt2Shorts

Turn a single text prompt into a **finished, downloadable short-form video** — script, voice-over, captions, and background clips — with an in-browser timeline editor.

Inspired by [maheshpaulj/Prompt2Shorts](https://github.com/maheshpaulj/Prompt2Shorts), but this version **actually assembles the final video**: it stitches the narration, captions, and footage into one vertical (9:16) clip you can download, entirely in the browser. It also runs with **zero API keys** out of the box.

## What it does

1. **Prompt → script.** Enter an idea; an AI scriptwriter breaks it into 4–6 scenes (hook → points → call-to-action), each with narration, an on-screen caption, and a visual keyword.
2. **Script → voice-over.** Each scene's narration is spoken using free text-to-speech (no key required), with a choice of voices.
3. **Keywords → footage.** Each scene gets a matching vertical stock clip from Pexels — or a clean animated gradient if no Pexels key is set.
4. **Edit.** A timeline editor lets you rewrite captions and narration, swap clips, reorder scenes, tune per-scene duration, change the voice, and add/remove scenes — with a live canvas preview.
5. **Export.** One click renders everything to a single `.webm` video (canvas + audio captured via `MediaRecorder`) that you can download.

## Tech stack

- **Next.js 14** (App Router) + **TypeScript** + **Tailwind CSS**
- Canvas 2D rendering + **`MediaRecorder`** / **Web Audio API** for fully client-side video assembly
- Optional: any OpenAI-compatible LLM (script), Pexels (footage), free StreamElements TTS (voice, proxied)

## Getting started

```bash
npm install
npm run dev
# open http://localhost:3000
```

That's it — the app is fully functional with no configuration.

## Optional API keys

Every key is optional and only improves quality. Copy `.env.example` to `.env.local` and fill in what you have:

| Variable | Purpose | Without it |
| --- | --- | --- |
| `LLM_API_KEY` | Script generation via any OpenAI-compatible chat API | A built-in offline script generator is used |
| `LLM_BASE_URL` | LLM endpoint base URL (default `https://api.openai.com/v1`) | — |
| `LLM_MODEL` | Model name (default `gpt-4o-mini`) | — |
| `PEXELS_API_KEY` | Vertical stock background clips ([free key](https://www.pexels.com/api/)) | Animated gradient backgrounds |

The LLM endpoint is OpenAI-compatible, so it works with OpenAI, OpenRouter, Together, Groq, a local model, etc. — just point `LLM_BASE_URL` and `LLM_MODEL` at your provider.

## How the export works

The original project showed the script, audio, and clips separately and never combined them. Here, export:

1. Fetches and decodes the TTS audio for every scene (Web Audio `AudioBuffer`).
2. Draws each scene to an offscreen 1080×1920 canvas (background clip or gradient + lower-third captions).
3. Captures the canvas video track and the scheduled audio track into one `MediaStream`.
4. Records it with `MediaRecorder` and hands back a downloadable `.webm`.

Everything runs in the browser — no server-side ffmpeg or rendering farm.

## Project structure

```
src/
├── app/
│   ├── page.tsx                 # Orchestrates prompt → generate → editor
│   ├── layout.tsx, globals.css
│   └── api/
│       ├── generateScript/      # LLM or offline fallback → scenes
│       ├── fetchVideos/         # Pexels or null (→ gradient)
│       └── tts/                 # Free TTS proxy (same-origin, no key)
├── components/
│   ├── PromptForm.tsx           # Landing / prompt input
│   ├── Editor.tsx               # Timeline editor + export UI
│   └── Preview.tsx              # Canvas player (play/seek/scrub)
└── lib/
    ├── types.ts, id.ts, palette.ts
    ├── fallbackScript.ts        # Offline script generator
    ├── render.ts                # Shared canvas drawing (preview + export)
    ├── tts.ts                   # Voices, TTS URLs, audio decoding
    └── export.ts                # Canvas + MediaRecorder assembly
```

## Notes & limitations

- Export format is `.webm` (broadly supported by browsers, VLC, and editors). Convert to `.mp4` with any tool if a platform needs it.
- Stock clips are only used in the export if their CDN allows cross-origin access; otherwise that scene falls back to its gradient so the canvas stays recordable.
- Free TTS quality is "good enough" for drafts; plug in a premium TTS provider for production-grade narration.

## License

MIT
