"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { Scene } from "@/lib/types";
import { CANVAS_W, CANVAS_H, drawScene } from "@/lib/render";
import { ttsUrl } from "@/lib/tts";

export interface PreviewHandle {
  seekToScene: (index: number) => void;
}

interface Props {
  scenes: Scene[];
  voice: string;
  onActiveScene?: (index: number) => void;
}

const Preview = forwardRef<PreviewHandle, Props>(function Preview(
  { scenes, voice, onActiveScene },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoMap = useRef<Map<string, HTMLVideoElement | null>>(new Map());
  const audioMap = useRef<Map<string, HTMLAudioElement>>(new Map());

  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [muted, setMuted] = useState(false);

  const playingRef = useRef(false);
  const timeRef = useRef(0);
  const wallStartRef = useRef(0);
  const baseTimeRef = useRef(0);
  const activeIdxRef = useRef(-1);
  const rafRef = useRef<number>(0);

  const durations = scenes.map((s) => Math.max(0.5, s.duration));
  const starts = durations.reduce<number[]>((acc, d, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + durations[i - 1]);
    return acc;
  }, []);
  const total = durations.reduce((a, b) => a + b, 0);

  // Preload background clips (clean CORS so the canvas stays exportable).
  useEffect(() => {
    const map = videoMap.current;
    scenes.forEach((s) => {
      if (!s.videoUrl) {
        map.set(s.id, null);
        return;
      }
      const existing = map.get(s.id) as HTMLVideoElement | undefined;
      if (existing && existing.dataset.src === s.videoUrl) return;
      const v = document.createElement("video");
      v.crossOrigin = "anonymous";
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = "auto";
      v.dataset.src = s.videoUrl;
      v.src = s.videoUrl;
      v.onerror = () => map.set(s.id, null);
      map.set(s.id, v);
    });
    // drop removed scenes
    const ids = new Set(scenes.map((s) => s.id));
    Array.from(map.keys()).forEach((k) => {
      if (!ids.has(k)) map.delete(k);
    });
  }, [scenes]);

  function getAudio(scene: Scene): HTMLAudioElement | null {
    if (!scene.narration.trim()) return null;
    const map = audioMap.current;
    const existing = map.get(scene.id);
    const url = ttsUrl(scene.narration, voice);
    if (existing && existing.dataset.url === url) return existing;
    const a = new Audio(url);
    a.dataset.url = url;
    a.preload = "auto";
    map.set(scene.id, a);
    return a;
  }

  const drawAt = useCallback(
    (t: number) => {
      const ctx = canvasRef.current?.getContext("2d");
      if (!ctx) return;
      let idx = starts.findIndex((s, i) => t >= s && t < s + durations[i]);
      if (idx < 0) idx = t >= total ? scenes.length - 1 : 0;
      const scene = scenes[idx];
      if (!scene) return;
      const v = videoMap.current.get(scene.id) ?? null;
      drawScene(ctx, scene, v && v.readyState >= 2 ? v : null, t - starts[idx]);
    },
    [scenes, starts, durations, total]
  );

  const stopAllAudio = useCallback(() => {
    audioMap.current.forEach((a) => {
      a.pause();
    });
  }, []);

  const setActive = useCallback(
    (idx: number, t: number, withSound: boolean) => {
      if (idx === activeIdxRef.current) return;
      // pause previous
      const prev = scenes[activeIdxRef.current];
      if (prev) {
        videoMap.current.get(prev.id)?.pause();
        audioMap.current.get(prev.id)?.pause();
      }
      activeIdxRef.current = idx;
      const scene = scenes[idx];
      if (scene) {
        const v = videoMap.current.get(scene.id);
        if (v) v.play().catch(() => {});
        if (withSound && !muted) {
          const a = getAudio(scene);
          if (a) {
            a.currentTime = Math.max(0, t - starts[idx]);
            a.play().catch(() => {});
          }
        }
        onActiveScene?.(idx);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scenes, starts, muted, onActiveScene]
  );

  const loop = useCallback(() => {
    const now = performance.now() / 1000;
    const t = baseTimeRef.current + (now - wallStartRef.current);
    if (t >= total) {
      timeRef.current = total;
      setTime(total);
      drawAt(total);
      stopAllAudio();
      playingRef.current = false;
      setPlaying(false);
      activeIdxRef.current = -1;
      return;
    }
    timeRef.current = t;
    setTime(t);
    let idx = starts.findIndex((s, i) => t >= s && t < s + durations[i]);
    if (idx < 0) idx = 0;
    setActive(idx, t, true);
    drawAt(t);
    rafRef.current = requestAnimationFrame(loop);
  }, [total, starts, durations, drawAt, setActive, stopAllAudio]);

  function play() {
    if (playingRef.current) return;
    let t = timeRef.current;
    if (t >= total - 0.01) t = 0; // restart from top
    baseTimeRef.current = t;
    wallStartRef.current = performance.now() / 1000;
    activeIdxRef.current = -1;
    playingRef.current = true;
    setPlaying(true);
    rafRef.current = requestAnimationFrame(loop);
  }

  function pause() {
    playingRef.current = false;
    setPlaying(false);
    cancelAnimationFrame(rafRef.current);
    stopAllAudio();
    activeIdxRef.current = -1;
  }

  const seek = useCallback(
    (t: number) => {
      const clamped = Math.max(0, Math.min(total, t));
      timeRef.current = clamped;
      setTime(clamped);
      if (playingRef.current) {
        baseTimeRef.current = clamped;
        wallStartRef.current = performance.now() / 1000;
        activeIdxRef.current = -1;
      } else {
        drawAt(clamped);
      }
    },
    [total, drawAt]
  );

  useImperativeHandle(ref, () => ({
    seekToScene: (index: number) => {
      const start = starts[index] ?? 0;
      seek(start + 0.001);
    },
  }));

  // Redraw the current frame when content changes while paused.
  useEffect(() => {
    if (!playingRef.current) drawAt(Math.min(timeRef.current, total));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes, voice]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const pct = total > 0 ? (time / total) * 100 : 0;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-full max-w-[320px] overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="block aspect-[9/16] w-full"
          onClick={() => (playing ? pause() : play())}
        />
        {!playing && (
          <button
            onClick={play}
            aria-label="Play"
            className="absolute inset-0 grid place-items-center bg-black/20 transition hover:bg-black/10"
          >
            <span className="grid h-16 w-16 place-items-center rounded-full bg-white/90 text-2xl text-black">
              ▶
            </span>
          </button>
        )}
      </div>

      {/* transport */}
      <div className="w-full max-w-[320px]">
        <input
          type="range"
          min={0}
          max={total}
          step={0.01}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          className="w-full accent-accent"
        />
        <div className="mt-1 flex items-center justify-between text-xs text-white/50">
          <button
            onClick={() => (playing ? pause() : play())}
            className="rounded-md bg-white/10 px-3 py-1 font-medium text-white hover:bg-white/20"
          >
            {playing ? "❚❚ Pause" : "▶ Play"}
          </button>
          <span>
            {time.toFixed(1)}s / {total.toFixed(1)}s
          </span>
          <button
            onClick={() => {
              setMuted((m) => !m);
              if (!muted) stopAllAudio();
            }}
            className="rounded-md bg-white/10 px-3 py-1 font-medium text-white hover:bg-white/20"
          >
            {muted ? "🔇 Muted" : "🔊 Sound"}
          </button>
        </div>
      </div>
    </div>
  );
});

export default Preview;
