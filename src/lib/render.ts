import type { Scene } from "./types";

export const CANVAS_W = 1080;
export const CANVAS_H = 1920;

/** Draw `media` (image or video) to cover the canvas, cropping the overflow. */
function drawCover(
  ctx: CanvasRenderingContext2D,
  media: HTMLVideoElement | HTMLImageElement,
  w: number,
  h: number
): boolean {
  const mw =
    media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth;
  const mh =
    media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight;
  if (!mw || !mh) return false;

  const scale = Math.max(w / mw, h / mh);
  const dw = mw * scale;
  const dh = mh * scale;
  ctx.drawImage(media, (w - dw) / 2, (h - dh) / 2, dw, dh);
  return true;
}

/** Animated diagonal gradient used when there is no background clip. */
function drawGradient(
  ctx: CanvasRenderingContext2D,
  colors: [string, string],
  t: number,
  w: number,
  h: number
) {
  const shift = (Math.sin(t * 0.6) + 1) / 2; // 0..1
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, colors[0]);
  g.addColorStop(Math.min(0.85, 0.4 + shift * 0.3), colors[1]);
  g.addColorStop(1, colors[0]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Soft drifting blobs for a bit of life.
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 3; i++) {
    const cx = w * (0.3 + 0.4 * Math.sin(t * 0.4 + i * 2));
    const cy = h * (0.3 + 0.4 * Math.cos(t * 0.3 + i));
    const r = Math.min(w, h) * 0.35;
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, "#ffffff");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draw the lower-third caption with a readable backing. */
function drawCaption(
  ctx: CanvasRenderingContext2D,
  text: string,
  w: number,
  h: number
) {
  if (!text.trim()) return;
  const fontSize = Math.round(w * 0.062);
  ctx.font = `800 ${fontSize}px var(--font-inter), system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const maxWidth = w * 0.84;
  const lines = wrapLines(ctx, text.toUpperCase(), maxWidth);
  const lineHeight = fontSize * 1.18;
  const blockH = lines.length * lineHeight;
  const startY = h * 0.74 - blockH / 2;

  lines.forEach((ln, i) => {
    const y = startY + i * lineHeight + lineHeight / 2;
    // Stroke for contrast against any background.
    ctx.lineJoin = "round";
    ctx.lineWidth = fontSize * 0.18;
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(ln, w / 2, y);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(ln, w / 2, y);
  });
}

/**
 * Render one frame for `scene`. `sceneTime` is seconds elapsed within the
 * scene; `videoEl` is the (optional) preloaded background clip for it.
 */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  videoEl: HTMLVideoElement | null,
  sceneTime: number,
  w = CANVAS_W,
  h = CANVAS_H
) {
  ctx.clearRect(0, 0, w, h);

  let drewVideo = false;
  if (videoEl && videoEl.readyState >= 2) {
    drewVideo = drawCover(ctx, videoEl, w, h);
  }
  if (!drewVideo) {
    drawGradient(ctx, scene.gradient, sceneTime, w, h);
  }

  // Dark scrim at the bottom so captions stay legible over busy footage.
  const scrim = ctx.createLinearGradient(0, h * 0.55, 0, h);
  scrim.addColorStop(0, "rgba(0,0,0,0)");
  scrim.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);

  drawCaption(ctx, scene.caption, w, h);
}
