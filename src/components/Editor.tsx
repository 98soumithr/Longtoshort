"use client";

import { useRef, useState } from "react";
import type { Project, Scene } from "@/lib/types";
import { uid } from "@/lib/id";
import { gradientForIndex } from "@/lib/palette";
import { estimateDuration, VOICES } from "@/lib/tts";
import { renderProject, type ExportProgress } from "@/lib/export";
import Preview, { type PreviewHandle } from "./Preview";

export default function Editor({
  project,
  onChange,
  onReset,
}: {
  project: Project;
  onChange: (p: Project) => void;
  onReset: () => void;
}) {
  const previewRef = useRef<PreviewHandle>(null);
  const [voice, setVoice] = useState<string>(VOICES[0]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [refetching, setRefetching] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  const scenes = project.scenes;

  function update(patch: Partial<Project>) {
    onChange({ ...project, ...patch });
  }
  function updateScene(id: string, patch: Partial<Scene>) {
    update({ scenes: scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  }
  function removeScene(id: string) {
    if (scenes.length <= 1) return;
    update({ scenes: scenes.filter((s) => s.id !== id) });
  }
  function moveScene(idx: number, dir: -1 | 1) {
    const j = idx + dir;
    if (j < 0 || j >= scenes.length) return;
    const next = [...scenes];
    [next[idx], next[j]] = [next[j], next[idx]];
    update({ scenes: next });
  }
  function addScene() {
    const narration = "New scene narration.";
    const scene: Scene = {
      id: uid(),
      narration,
      caption: "New caption",
      keyword: "abstract",
      duration: estimateDuration(narration),
      gradient: gradientForIndex(scenes.length),
    };
    update({ scenes: [...scenes, scene] });
  }

  async function refetchClip(scene: Scene) {
    setRefetching(scene.id);
    try {
      const res = await fetch("/api/fetchVideos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywords: [scene.keyword] }),
      });
      const data = await res.json();
      updateScene(scene.id, { videoUrl: data?.videos?.[0]?.url ?? undefined });
    } catch {
      /* ignore */
    } finally {
      setRefetching(null);
    }
  }

  async function handleExport() {
    setResultUrl(null);
    setExporting(true);
    setProgress({ stage: "audio", ratio: 0, message: "Starting…" });
    try {
      const blob = await renderProject(scenes, voice, setProgress);
      const url = URL.createObjectURL(blob);
      setResultUrl(url);
    } catch (e) {
      setProgress({
        stage: "done",
        ratio: 0,
        message: e instanceof Error ? e.message : "Export failed.",
      });
    } finally {
      setExporting(false);
    }
  }

  const safeName =
    (project.title || "short").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") ||
    "short";

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      {/* header */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onReset}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
          >
            ← New
          </button>
          <input
            value={project.title}
            onChange={(e) => update({ title: e.target.value })}
            className="rounded-lg bg-transparent px-1 text-xl font-bold outline-none focus:bg-white/5"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-white/50">Voice</label>
          <select
            value={voice}
            onChange={(e) => setVoice(e.target.value)}
            className="rounded-lg border border-white/10 bg-panel px-3 py-2 text-sm outline-none"
          >
            {VOICES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="rounded-lg bg-gradient-to-r from-accent to-accent2 px-5 py-2 font-semibold text-white transition enabled:hover:opacity-90 disabled:opacity-50"
          >
            {exporting ? "Exporting…" : "⬇ Export video"}
          </button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* preview column */}
        <div className="lg:sticky lg:top-6 lg:self-start">
          <Preview
            ref={previewRef}
            scenes={scenes}
            voice={voice}
            onActiveScene={setActiveIdx}
          />
          <p className="mt-3 text-center text-xs text-white/40">
            {scenes.length} scenes · vertical 1080×1920
          </p>
        </div>

        {/* scene editor column */}
        <div className="space-y-3">
          {scenes.map((scene, i) => (
            <div
              key={scene.id}
              className={`rounded-2xl border bg-panel/60 p-4 transition ${
                activeIdx === i ? "border-accent/60" : "border-white/10"
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <button
                  onClick={() => previewRef.current?.seekToScene(i)}
                  className="text-sm font-semibold text-accent hover:underline"
                >
                  ▶ Scene {i + 1}
                </button>
                <div className="flex items-center gap-1 text-white/50">
                  <button
                    onClick={() => moveScene(i, -1)}
                    disabled={i === 0}
                    className="rounded px-2 py-1 hover:bg-white/10 disabled:opacity-30"
                    aria-label="Move up"
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => moveScene(i, 1)}
                    disabled={i === scenes.length - 1}
                    className="rounded px-2 py-1 hover:bg-white/10 disabled:opacity-30"
                    aria-label="Move down"
                  >
                    ↓
                  </button>
                  <button
                    onClick={() => removeScene(scene.id)}
                    disabled={scenes.length <= 1}
                    className="rounded px-2 py-1 text-red-300 hover:bg-red-500/10 disabled:opacity-30"
                    aria-label="Delete scene"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <label className="mb-1 block text-xs uppercase tracking-wide text-white/40">
                On-screen caption
              </label>
              <input
                value={scene.caption}
                onChange={(e) => updateScene(scene.id, { caption: e.target.value })}
                className="mb-3 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm outline-none focus:border-accent/50"
              />

              <label className="mb-1 block text-xs uppercase tracking-wide text-white/40">
                Narration (voice-over)
              </label>
              <textarea
                value={scene.narration}
                onChange={(e) => updateScene(scene.id, { narration: e.target.value })}
                rows={2}
                className="mb-3 w-full resize-none rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm outline-none focus:border-accent/50"
              />

              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[140px]">
                  <label className="mb-1 block text-xs uppercase tracking-wide text-white/40">
                    Clip keyword
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={scene.keyword}
                      onChange={(e) =>
                        updateScene(scene.id, { keyword: e.target.value })
                      }
                      className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm outline-none focus:border-accent/50"
                    />
                    <button
                      onClick={() => refetchClip(scene)}
                      disabled={refetching === scene.id}
                      className="whitespace-nowrap rounded-lg border border-white/10 bg-white/5 px-3 text-sm hover:bg-white/10 disabled:opacity-50"
                    >
                      {refetching === scene.id ? "…" : "↻ clip"}
                    </button>
                  </div>
                </div>
                <div className="min-w-[150px]">
                  <label className="mb-1 block text-xs uppercase tracking-wide text-white/40">
                    Duration {scene.duration.toFixed(1)}s
                  </label>
                  <input
                    type="range"
                    min={1.5}
                    max={15}
                    step={0.5}
                    value={scene.duration}
                    onChange={(e) =>
                      updateScene(scene.id, { duration: Number(e.target.value) })
                    }
                    className="w-full accent-accent"
                  />
                </div>
              </div>

              <p className="mt-2 text-xs text-white/40">
                Background: {scene.videoUrl ? "🎬 stock clip" : "🌈 animated gradient"}
              </p>
            </div>
          ))}

          <button
            onClick={addScene}
            className="w-full rounded-2xl border border-dashed border-white/20 py-3 text-sm text-white/60 hover:border-accent/50 hover:text-white"
          >
            + Add scene
          </button>
        </div>
      </div>

      {/* export overlay */}
      {(exporting || resultUrl || progress) && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-panel p-6 text-center">
            {!resultUrl ? (
              <>
                <h3 className="text-lg font-bold">Rendering your video</h3>
                <p className="mt-2 text-sm text-white/60">{progress?.message}</p>
                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-accent to-accent2 transition-all"
                    style={{ width: `${Math.round((progress?.ratio ?? 0) * 100)}%` }}
                  />
                </div>
                {!exporting && (
                  <button
                    onClick={() => setProgress(null)}
                    className="mt-4 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
                  >
                    Close
                  </button>
                )}
              </>
            ) : (
              <>
                <h3 className="text-lg font-bold">Your video is ready 🎉</h3>
                <video
                  src={resultUrl}
                  controls
                  className="mx-auto mt-4 max-h-[50vh] rounded-xl border border-white/10"
                />
                <div className="mt-4 flex justify-center gap-3">
                  <a
                    href={resultUrl}
                    download={`${safeName}.webm`}
                    className="rounded-lg bg-gradient-to-r from-accent to-accent2 px-5 py-2 font-semibold text-white hover:opacity-90"
                  >
                    ⬇ Download
                  </a>
                  <button
                    onClick={() => {
                      URL.revokeObjectURL(resultUrl);
                      setResultUrl(null);
                      setProgress(null);
                    }}
                    className="rounded-lg border border-white/10 bg-white/5 px-5 py-2 hover:bg-white/10"
                  >
                    Done
                  </button>
                </div>
                <p className="mt-3 text-xs text-white/40">
                  Saved as .webm — playable in browsers, VLC, and most editors.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
