import type { Scene } from "./types";
import { CANVAS_W, CANVAS_H, drawScene } from "./render";
import { fetchAudioBuffer } from "./tts";

export interface ExportProgress {
  stage: "audio" | "video" | "recording" | "done";
  ratio: number; // 0..1
  message: string;
}

/**
 * Load a background clip with CORS enabled so the canvas stays untainted
 * (required for recording). Resolves null if the clip can't be used cleanly —
 * the scene then falls back to its animated gradient.
 */
function loadVideo(url: string): Promise<HTMLVideoElement | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.crossOrigin = "anonymous";
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    const done = (el: HTMLVideoElement | null) => resolve(el);
    const timer = setTimeout(() => done(null), 12000);
    v.onloadeddata = () => {
      clearTimeout(timer);
      v.play().then(() => done(v)).catch(() => done(null));
    };
    v.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
  });
}

function pickMimeType(): string {
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c)) {
      return c;
    }
  }
  return "video/webm";
}

/**
 * Render the whole project to a single WebM file entirely in the browser:
 * draws each scene to a canvas, schedules the TTS audio in sync, and captures
 * both tracks with MediaRecorder. This is the "actually convert" step.
 */
export async function renderProject(
  scenes: Scene[],
  voice: string,
  onProgress: (p: ExportProgress) => void,
  fps = 30
): Promise<Blob> {
  const audioCtx = new (window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext)();
  if (audioCtx.state === "suspended") await audioCtx.resume();

  // 1. Fetch + decode narration for every scene.
  const buffers: (AudioBuffer | null)[] = [];
  for (let i = 0; i < scenes.length; i++) {
    onProgress({
      stage: "audio",
      ratio: i / Math.max(1, scenes.length),
      message: `Generating voice-over ${i + 1}/${scenes.length}…`,
    });
    buffers.push(
      scenes[i].narration.trim()
        ? await fetchAudioBuffer(audioCtx, scenes[i].narration, voice)
        : null
    );
  }

  // 2. Per-scene duration = max(editor duration, actual audio length).
  const durations = scenes.map((s, i) => {
    const audioLen = buffers[i]?.duration ?? 0;
    return Math.max(s.duration, audioLen, 1.5);
  });
  const total = durations.reduce((a, b) => a + b, 0);
  const starts = durations.reduce<number[]>((acc, d, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + durations[i - 1]);
    return acc;
  }, []);

  // 3. Preload background clips (clean-CORS only).
  onProgress({ stage: "video", ratio: 0, message: "Loading background clips…" });
  const videoEls = await Promise.all(
    scenes.map((s) => (s.videoUrl ? loadVideo(s.videoUrl) : Promise.resolve(null)))
  );

  // 4. Set up canvas + combined media stream.
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext("2d")!;

  const canvasStream = canvas.captureStream(fps);
  const dest = audioCtx.createMediaStreamDestination();
  const stream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const recorder = new MediaRecorder(stream, {
    mimeType: pickMimeType(),
    videoBitsPerSecond: 6_000_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  return new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error("Recording failed"));
    recorder.onstop = () => {
      videoEls.forEach((v) => v?.pause());
      audioCtx.close().catch(() => {});
      resolve(new Blob(chunks, { type: "video/webm" }));
    };

    const startTime = audioCtx.currentTime + 0.15;

    // Schedule each narration clip on the audio graph.
    buffers.forEach((buf, i) => {
      if (!buf) return;
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(dest);
      src.start(startTime + starts[i]);
    });

    recorder.start();

    const tick = () => {
      const elapsed = audioCtx.currentTime - startTime;
      if (elapsed >= total) {
        // Hold the final frame briefly, then stop.
        const last = scenes.length - 1;
        drawScene(ctx, scenes[last], videoEls[last], durations[last]);
        recorder.stop();
        onProgress({ stage: "done", ratio: 1, message: "Finalizing…" });
        return;
      }
      const clamped = Math.max(0, elapsed);
      let idx = starts.findIndex(
        (s, i) => clamped >= s && clamped < s + durations[i]
      );
      if (idx < 0) idx = 0;
      drawScene(ctx, scenes[idx], videoEls[idx], clamped - starts[idx]);
      onProgress({
        stage: "recording",
        ratio: clamped / total,
        message: `Recording… ${Math.round((clamped / total) * 100)}%`,
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
