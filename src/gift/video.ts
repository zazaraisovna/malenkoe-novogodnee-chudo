import type { GiftConfig } from '../data/types';
import { renderGlobe } from '../globe/render';

export interface VideoCapability {
  supported: boolean;
  mimeType: string | null;
  reason?: string;
  /** Short Russian note when export is unavailable on this browser. */
  unsupportedNote?: string;
}

/** Prefer codecs that actually emit frames from canvas streams (vp9+timeslice is flaky). */
const CANDIDATE_TYPES = [
  'video/webm;codecs=vp8',
  'video/webm',
  'video/webm;codecs=vp9',
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1',
  'video/mp4',
];

function isAppleTouchBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS desktop UA
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

/**
 * Canvas → MediaRecorder is unreliable on many iOS Safari builds:
 * isTypeSupported often lies; start() or the blob comes back empty.
 */
function appleCanvasRecorderLikelyBroken(): boolean {
  if (!isAppleTouchBrowser()) return false;
  // If the only "supported" types are mp4 variants, treat as unsupported —
  // canvas capture to mp4 MediaRecorder rarely works on iOS.
  const supported = CANDIDATE_TYPES.filter((t) => {
    try {
      return MediaRecorder.isTypeSupported(t);
    } catch {
      return false;
    }
  });
  if (supported.length === 0) return true;
  return supported.every((t) => t.includes('mp4'));
}

export function probeVideoExport(): VideoCapability {
  if (typeof window === 'undefined') {
    return { supported: false, mimeType: null, reason: 'no-window' };
  }
  if (typeof MediaRecorder === 'undefined') {
    return {
      supported: false,
      mimeType: null,
      reason: 'no-MediaRecorder',
      unsupportedNote:
        'Этот браузер не умеет записывать видео. Отправь подарок ссылкой.',
    };
  }
  const canvas = document.createElement('canvas');
  if (typeof canvas.captureStream !== 'function') {
    return {
      supported: false,
      mimeType: null,
      reason: 'no-captureStream',
      unsupportedNote:
        'Запись с холста здесь недоступна. Отправь подарок ссылкой.',
    };
  }

  if (appleCanvasRecorderLikelyBroken()) {
    return {
      supported: false,
      mimeType: null,
      reason: 'ios-canvas-recorder',
      unsupportedNote:
        'На iPhone/iPad запись видео из браузера обычно не работает. Отправь чудо ссылкой — так надёжнее.',
    };
  }

  let mimeType: string | null = null;
  for (const type of CANDIDATE_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(type)) {
        mimeType = type;
        break;
      }
    } catch {
      /* ignore */
    }
  }
  if (!mimeType) {
    return {
      supported: false,
      mimeType: null,
      reason: 'no-mime',
      unsupportedNote:
        'Нет подходящего формата видео на этом устройстве. Отправь подарок ссылкой.',
    };
  }
  return { supported: true, mimeType };
}

function loadSvgImage(svgMarkup: string): Promise<HTMLImageElement> {
  const tryBlob = () =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('svg-blob-failed'));
      };
      img.src = url;
    });

  const tryDataUrl = () =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('svg-data-failed'));
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
    });

  return tryBlob().catch(() => tryDataUrl());
}

function extractSvg(globeHtml: string): string {
  const match = globeHtml.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) throw new Error('no-svg');
  // Strip existing xmlns/width/height so we set a single clean root (Safari is picky).
  return match[0]
    .replace(/\sxmlns="[^"]*"/gi, '')
    .replace(/\swidth="[^"]*"/gi, '')
    .replace(/\sheight="[^"]*"/gi, '')
    .replace(
      /^<svg\b/i,
      '<svg xmlns="http://www.w3.org/2000/svg" width="520" height="546"',
    );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

interface SnowDot {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
}

async function ensureExportFonts(): Promise<void> {
  try {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, 1500);
        }),
      ]);
    }
  } catch {
    /* system fallbacks still draw */
  }
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxPx: number,
  minPx: number,
  /** e.g. `800 Nunito, system-ui, sans-serif` — size is inserted after weight */
  weightAndFamily: string,
): number {
  let size = maxPx;
  const space = weightAndFamily.indexOf(' ');
  const weight = space === -1 ? '400' : weightAndFamily.slice(0, space);
  const family = space === -1 ? weightAndFamily : weightAndFamily.slice(space + 1);
  while (size > minPx) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  return minPx;
}

function listMimeFallbacks(preferred: string): string[] {
  const ordered = [preferred, ...CANDIDATE_TYPES.filter((t) => t !== preferred)];
  const out: string[] = [];
  for (const type of ordered) {
    try {
      if (MediaRecorder.isTypeSupported(type)) out.push(type);
    } catch {
      /* ignore */
    }
  }
  // Last resort: browser default
  out.push('');
  return out;
}

function createRecorder(
  stream: MediaStream,
  mimeType: string,
): { recorder: MediaRecorder; mimeType: string } {
  const attempts: Array<{ mimeType: string; opts: MediaRecorderOptions }> = [];
  if (mimeType) {
    attempts.push({
      mimeType,
      opts: { mimeType, videoBitsPerSecond: 2_500_000 },
    });
    attempts.push({ mimeType, opts: { mimeType } });
  }
  attempts.push({ mimeType: mimeType || 'browser-default', opts: {} });

  let lastErr: unknown;
  for (const attempt of attempts) {
    try {
      const recorder = new MediaRecorder(stream, attempt.opts);
      const used =
        recorder.mimeType ||
        attempt.opts.mimeType ||
        mimeType ||
        'video/webm';
      return { recorder, mimeType: used };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error('recorder-create-failed');
}

function startRecorder(recorder: MediaRecorder, mimeType: string): void {
  // vp9 + timeslice often yields empty blobs; vp8/webm tolerates a mild timeslice
  // and gets more reliable duration metadata on mobile.
  const preferTimeslice =
    /webm/i.test(mimeType) && !/vp9/i.test(mimeType);
  try {
    if (preferTimeslice) recorder.start(250);
    else recorder.start();
  } catch (err) {
    try {
      recorder.start();
    } catch {
      throw err instanceof Error ? err : new Error('recorder-start-failed');
    }
  }
}

/** Renders a short vertical (9:16) clip: globe + snow + greeting. */
export async function recordGiftVideo(
  gift: GiftConfig,
  mimeType: string,
  onProgress?: (phase: string) => void,
): Promise<Blob> {
  const width = 720;
  const height = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no-2d');

  onProgress?.('prepare');
  await ensureExportFonts();
  const globeHtml = renderGlobe({
    gift,
    size: 'hero',
    snowing: false,
    glowing: true,
    lit: true,
    swaying: false,
  });
  const img = await loadSvgImage(extractSvg(globeHtml));

  // Warm a frame before captureStream so the track isn't blank on picky engines.
  ctx.fillStyle = '#9fc9d8';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, (width - 520) / 2, 160, 520, 546);

  const stream = canvas.captureStream(30);
  if (stream.getVideoTracks().length === 0) {
    throw new Error('no-video-track');
  }

  const mimeFallbacks = listMimeFallbacks(mimeType);
  let lastError: Error | null = null;

  try {
    for (const candidate of mimeFallbacks) {
      try {
        const blob = await recordOnce({
          gift,
          ctx,
          img,
          stream,
          mimeType: candidate,
          width,
          height,
          onProgress,
        });
        if (blob.size < 512) {
          lastError = new Error('empty-blob');
          continue;
        }
        return blob;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('record-failed');
      }
    }
    throw lastError ?? new Error('record-failed');
  } finally {
    stream.getTracks().forEach((tr) => tr.stop());
  }
}

async function recordOnce(opts: {
  gift: GiftConfig;
  ctx: CanvasRenderingContext2D;
  img: HTMLImageElement;
  stream: MediaStream;
  mimeType: string;
  width: number;
  height: number;
  onProgress?: (phase: string) => void;
}): Promise<Blob> {
  const { gift, ctx, img, stream, width, height } = opts;
  const { recorder, mimeType } = createRecorder(stream, opts.mimeType);
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  let raf = 0;
  let settled = false;
  let resolveDone!: (blob: Blob) => void;
  let rejectDone!: (err: Error) => void;
  let stopRequested = false;

  const finishOk = (blob: Blob) => {
    if (settled) return;
    settled = true;
    resolveDone(blob);
  };

  const finishErr = (err: Error) => {
    if (settled) return;
    settled = true;
    rejectDone(err);
  };

  const requestStop = () => {
    if (stopRequested) return;
    stopRequested = true;
    cancelAnimationFrame(raf);
    raf = 0;
    try {
      if (recorder.state === 'recording' || recorder.state === 'paused') {
        // Flush final data without timeslice reliance
        try {
          recorder.requestData?.();
        } catch {
          /* optional */
        }
        recorder.stop();
      } else if (recorder.state === 'inactive') {
        finishErr(new Error('recorder-inactive'));
      }
    } catch (err) {
      finishErr(err instanceof Error ? err : new Error('recorder-stop-failed'));
    }
  };

  const done = new Promise<Blob>((resolve, reject) => {
    resolveDone = resolve;
    rejectDone = reject;
    recorder.onerror = () => {
      cancelAnimationFrame(raf);
      finishErr(new Error('recorder-error'));
    };
    recorder.onstop = () => {
      cancelAnimationFrame(raf);
      const first = chunks[0];
      const chunkType =
        typeof first === 'object' && first !== null && 'type' in first
          ? String((first as Blob).type || '')
          : '';
      const blob = new Blob(chunks, {
        type: mimeType.split(';')[0] || chunkType || 'video/webm',
      });
      if (blob.size < 512) {
        finishErr(new Error('empty-blob'));
        return;
      }
      finishOk(blob);
    };
  });

  const flakes: SnowDot[] = Array.from({ length: 48 }, (_, i) => ({
    x: (i * 97) % width,
    y: (i * 53) % height,
    r: 1.2 + (i % 4),
    speed: 0.9 + (i % 5) * 0.35,
    drift: ((i % 7) - 3) * 0.15,
  }));

  const textMax = width - 96;
  const msgMax = width - 120;
  const brandY = 1230;
  const senderY = 1160;
  const messageBottom = senderY - 36;
  const greetingMaxLines = 2;
  const nameMaxLines = 2;

  const durationMs = 5200;
  const start = performance.now();

  const draw = (now: number) => {
    try {
      if (stopRequested || settled) return;
      const t = Math.min(1, (now - start) / durationMs);
      const sway = Math.sin(now / 420) * 0.035;

      const g = ctx.createLinearGradient(0, 0, 0, height);
      g.addColorStop(0, '#9fc9d8');
      g.addColorStop(0.45, '#c9e2eb');
      g.addColorStop(1, '#eef3f5');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      const a1 = ctx.createRadialGradient(width, 180, 20, width, 180, 420);
      a1.addColorStop(0, 'rgba(242,201,212,0.45)');
      a1.addColorStop(1, 'transparent');
      ctx.fillStyle = a1;
      ctx.fillRect(0, 0, width, height);

      const globeW = 520;
      const globeH = 546;
      const gx = (width - globeW) / 2;
      const gy = 160;
      ctx.save();
      ctx.translate(gx + globeW / 2, gy + globeH * 0.92);
      ctx.rotate(sway);
      ctx.translate(-(gx + globeW / 2), -(gy + globeH * 0.92));
      ctx.drawImage(img, gx, gy, globeW, globeH);
      ctx.restore();

      for (const flake of flakes) {
        flake.y += flake.speed;
        flake.x += flake.drift;
        if (flake.y > height) flake.y = -6;
        if (flake.x < 0) flake.x = width;
        if (flake.x > width) flake.x = 0;
        ctx.beginPath();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const fadeIn = (from: number, to: number) =>
        Math.max(0, Math.min(1, (t - from) / (to - from)));

      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';

      const nameSize = fitFontSize(
        ctx,
        gift.recipientName,
        textMax,
        54,
        28,
        '800 Nunito, system-ui, sans-serif',
      );
      ctx.fillStyle = `rgba(44,58,71,${0.95 * fadeIn(0.35, 0.48)})`;
      ctx.font = `800 ${nameSize}px Nunito, system-ui, sans-serif`;
      const nameEnd = wrapText(
        ctx,
        gift.recipientName,
        width / 2,
        760,
        textMax,
        Math.round(nameSize * 1.15),
        nameMaxLines,
      );

      const greeting = `С Новым годом, ${gift.recipientName}!`;
      const greetSize = fitFontSize(
        ctx,
        greeting,
        textMax,
        52,
        30,
        '600 Caveat, cursive',
      );
      const greetY = Math.max(nameEnd + 28, 820);
      ctx.fillStyle = `rgba(90,151,173,${0.98 * fadeIn(0.48, 0.6)})`;
      ctx.font = `600 ${greetSize}px Caveat, cursive`;
      const greetEnd = wrapText(
        ctx,
        greeting,
        width / 2,
        greetY,
        textMax,
        Math.round(greetSize * 1.1),
        greetingMaxLines,
      );

      const msgTop = Math.min(greetEnd + 36, messageBottom - 40);
      const msgBudget = Math.max(40, messageBottom - msgTop);
      let msgSize = 28;
      let msgLine = 34;
      let msgLines = Math.max(1, Math.floor(msgBudget / msgLine));
      while (msgSize > 18) {
        ctx.font = `600 ${msgSize}px Nunito, system-ui, sans-serif`;
        const needed = countWrapLines(ctx, gift.message, msgMax);
        if (needed <= msgLines) break;
        msgSize -= 2;
        msgLine = Math.round(msgSize * 1.2);
        msgLines = Math.max(1, Math.floor(msgBudget / msgLine));
      }
      ctx.fillStyle = `rgba(44,58,71,${0.92 * fadeIn(0.62, 0.74)})`;
      ctx.font = `600 ${msgSize}px Nunito, system-ui, sans-serif`;
      wrapText(ctx, gift.message, width / 2, msgTop, msgMax, msgLine, msgLines);

      ctx.fillStyle = `rgba(90,107,120,${0.95 * fadeIn(0.76, 0.88)})`;
      const senderLabel = `С любовью, ${gift.senderName}`;
      const senderSize = fitFontSize(
        ctx,
        senderLabel,
        textMax,
        26,
        18,
        '700 Nunito, system-ui, sans-serif',
      );
      ctx.font = `700 ${senderSize}px Nunito, system-ui, sans-serif`;
      wrapText(
        ctx,
        senderLabel,
        width / 2,
        senderY,
        textMax,
        Math.round(senderSize * 1.15),
        2,
      );

      ctx.globalAlpha = 0.85;
      roundRect(ctx, width / 2 - 160, 1204, 320, 40, 20);
      ctx.fillStyle = 'rgba(255,251,254,0.7)';
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#5a6b78';
      ctx.font = '700 18px Nunito, system-ui, sans-serif';
      ctx.fillText('Маленькое новогоднее чудо', width / 2, brandY);

      if (t < 1) {
        raf = requestAnimationFrame(draw);
      } else {
        requestStop();
      }
    } catch (err) {
      cancelAnimationFrame(raf);
      finishErr(err instanceof Error ? err : new Error('draw-failed'));
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        /* ignore */
      }
    }
  };

  opts.onProgress?.('record');
  try {
    startRecorder(recorder, mimeType);
    raf = requestAnimationFrame(draw);
  } catch (err) {
    cancelAnimationFrame(raf);
    finishErr(err instanceof Error ? err : new Error('recorder-start-failed'));
  }

  return done;
}

function countWrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 1;
  let line = '';
  let lines = 1;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines += 1;
      line = word;
      while (ctx.measureText(line).width > maxWidth && line.length > 1) {
        lines += 1;
        line = line.slice(Math.ceil(line.length / 2));
      }
    } else {
      line = test;
    }
  }
  return lines;
}

/** Draws wrapped text; returns the y of the last baseline used. */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = Infinity,
): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    ctx.fillText('', x, y);
    return y;
  }

  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    let piece = word;
    while (ctx.measureText(piece).width > maxWidth && piece.length > 1) {
      let cut = piece.length - 1;
      while (cut > 1 && ctx.measureText(piece.slice(0, cut)).width > maxWidth) {
        cut -= 1;
      }
      const head = piece.slice(0, cut);
      if (line) {
        lines.push(line);
        line = '';
      }
      lines.push(head);
      piece = piece.slice(cut);
      if (lines.length >= maxLines) break;
    }
    if (lines.length >= maxLines) break;
    const test = line ? `${line} ${piece}` : piece;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = piece;
      if (lines.length >= maxLines) {
        line = '';
        break;
      }
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);

  if (lines.length >= maxLines) {
    const joined = words.join(' ');
    const drawn = lines.join(' ');
    if (drawn.length < joined.length) {
      let last = lines[lines.length - 1] ?? '';
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[lines.length - 1] = `${last}…`;
    }
  }

  let yy = y;
  for (const row of lines.slice(0, maxLines)) {
    ctx.fillText(row, x, yy);
    yy += lineHeight;
  }
  return yy - lineHeight;
}

export function extensionForMime(mimeType: string): string {
  if (mimeType.includes('mp4')) return 'mp4';
  return 'webm';
}

export async function saveOrShareVideo(
  blob: Blob,
  filename: string,
): Promise<'shared' | 'downloaded' | 'cancelled' | 'failed'> {
  if (blob.size < 512) return 'failed';

  const file = new File([blob], filename, { type: blob.type || 'video/webm' });
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };

  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({
        files: [file],
        title: 'Маленькое новогоднее чудо',
        text: 'Моё новогоднее чудо',
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      /* fall through to download */
    }
  }

  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
