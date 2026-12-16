import type { GiftConfig } from '../data/types';
import { signoffPrefix } from '../data/catalog';
import {
  createEngine,
  getAudioContextCtor,
  type SoundEngine,
} from '../audio/engine';
import { LIT_SVG_STYLE, renderGlobe } from '../globe/render';

export interface VideoCapability {
  supported: boolean;
  mimeType: string | null;
  reason?: string;
}

const CANDIDATE_TYPES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4',
];

export function probeVideoExport(): VideoCapability {
  if (typeof window === 'undefined') {
    return { supported: false, mimeType: null, reason: 'no-window' };
  }
  if (typeof MediaRecorder === 'undefined') {
    return { supported: false, mimeType: null, reason: 'no-MediaRecorder' };
  }
  const canvas = document.createElement('canvas');
  if (typeof canvas.captureStream !== 'function') {
    return { supported: false, mimeType: null, reason: 'no-captureStream' };
  }
  let mimeType: string | null = null;
  for (const type of CANDIDATE_TYPES) {
    if (MediaRecorder.isTypeSupported(type)) {
      mimeType = type;
      break;
    }
  }
  if (!mimeType) {
    return { supported: false, mimeType: null, reason: 'no-mime' };
  }
  return { supported: true, mimeType };
}

function loadSvgImage(svgMarkup: string): Promise<HTMLImageElement> {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('svg-load-failed'));
    };
    img.src = url;
  });
}

/**
 * Turns the globe markup into a standalone SVG that can be loaded as an <img>.
 * It is parsed as strict XML, so a duplicated attribute (e.g. a second xmlns)
 * makes the browser refuse the whole image.
 */
export function extractSvg(globeHtml: string): string {
  const match = globeHtml.match(/<svg[\s\S]*<\/svg>/i);
  if (!match) throw new Error('no-svg');
  const svg = match[0];
  const hasNamespace = /<svg[^>]*\sxmlns\s*=/.test(svg);
  // The page stylesheet does not apply inside an SVG used as an <img>, so the
  // "lit" look (warm windows, glow) is embedded in the SVG itself.
  return svg.replace(
    /<svg\b/,
    `<svg${hasNamespace ? '' : ' xmlns="http://www.w3.org/2000/svg"'} width="520" height="546"`,
  ).replace(/(<svg[^>]*>)/, `$1${LIT_SVG_STYLE}`);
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

interface VideoAudio {
  engine: SoundEngine;
  ctx: AudioContext;
  stream: MediaStream;
}

/** Separate, silent-to-speakers audio graph whose output is recorded into the clip. */
function createVideoAudio(): VideoAudio | null {
  try {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;
    const ctx = new Ctor();
    const dest = ctx.createMediaStreamDestination();
    void ctx.resume().catch(() => undefined);
    return { engine: createEngine(ctx, dest), ctx, stream: dest.stream };
  } catch {
    return null;
  }
}

/** Canvas does not wait for web fonts, so make sure they are ready before drawing. */
async function ensureFonts(): Promise<void> {
  if (!('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load('800 54px Nunito', 'Аа'),
      document.fonts.load('600 28px Nunito', 'Аа'),
      document.fonts.load('700 26px Nunito', 'Аа'),
      document.fonts.load('600 58px Caveat', 'Аа'),
    ]);
  } catch {
    // Fall back to the system fonts from the font stack.
  }
}

interface SnowDot {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
}

/** Renders a short vertical (9:16) clip: globe + snow + greeting. */
export async function recordGiftVideo(
  gift: GiftConfig,
  mimeType: string,
): Promise<Blob> {
  // Created first, while the click that started the export still counts as a gesture.
  let sound = createVideoAudio();

  const width = 720;
  const height = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no-2d');

  await ensureFonts();
  const globeHtml = renderGlobe({
    gift,
    size: 'hero',
    snowing: false,
    glowing: true,
    lit: true,
    swaying: false,
  });
  const img = await loadSvgImage(extractSvg(globeHtml));

  const stream = canvas.captureStream(30);
  const chunks: BlobPart[] = [];
  const recorderOptions = { mimeType, videoBitsPerSecond: 2_500_000 };
  let recorder: MediaRecorder;
  try {
    if (!sound) throw new Error('no-audio');
    recorder = new MediaRecorder(
      new MediaStream([...stream.getVideoTracks(), ...sound.stream.getAudioTracks()]),
      recorderOptions,
    );
  } catch {
    // No audio support for this format: record the picture only.
    void sound?.ctx.close().catch(() => undefined);
    sound = null;
    recorder = new MediaRecorder(stream, recorderOptions);
  }

  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error('recorder-error'));
    recorder.onstop = () => {
      void sound?.ctx.close().catch(() => undefined);
      resolve(new Blob(chunks, { type: mimeType.split(';')[0] || 'video/webm' }));
    };
  });

  const flakes: SnowDot[] = Array.from({ length: 48 }, (_, i) => ({
    x: (i * 97) % width,
    y: (i * 53) % height,
    r: 1.2 + (i % 4),
    speed: 0.9 + (i % 5) * 0.35,
    drift: ((i % 7) - 3) * 0.15,
  }));

  const durationMs = 5200;
  const night = gift.style === 'night';
  const start = performance.now();
  let last = start;
  let raf = 0;

  const draw = (now: number) => {
    const t = Math.min(1, (now - start) / durationMs);
    // Frame-rate independent motion: a throttled tab gets bigger steps, not slower snow.
    const step = Math.min(4, Math.max(0.5, (now - last) / (1000 / 60)));
    last = now;
    const sway = Math.sin(now / 420) * 0.035;

    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, night ? '#0d1730' : '#9fc9d8');
    g.addColorStop(0.45, night ? '#1b3057' : '#c9e2eb');
    g.addColorStop(1, night ? '#34507d' : '#eef3f5');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);

    // soft pink/mint atmosphere
    const a1 = ctx.createRadialGradient(width, 180, 20, width, 180, 420);
    a1.addColorStop(0, night ? 'rgba(120,100,170,0.3)' : 'rgba(242,201,212,0.45)');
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
      flake.y += flake.speed * step;
      flake.x += flake.drift * step;
      if (flake.y > height) flake.y = -6;
      if (flake.x < 0) flake.x = width;
      if (flake.x > width) flake.x = 0;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Text phases
    const fadeIn = (from: number, to: number) =>
      Math.max(0, Math.min(1, (t - from) / (to - from)));

    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(${night ? '185,224,239' : '90,151,173'},${0.98 * fadeIn(0.38, 0.5)})`;
    ctx.font = '600 58px Caveat, cursive';
    wrapText(ctx, `С Новым годом, ${gift.recipientName}!`, width / 2, 830, width - 96, 62);

    ctx.fillStyle = `rgba(${night ? '238,244,251' : '44,58,71'},${0.92 * fadeIn(0.52, 0.64)})`;
    ctx.font = '600 28px Nunito, system-ui, sans-serif';
    wrapParagraphs(ctx, gift.message, width / 2, 950, width - 120, 36);

    ctx.fillStyle = `rgba(${night ? '185,201,220' : '90,107,120'},${0.95 * fadeIn(0.68, 0.8)})`;
    ctx.font = '700 26px Nunito, system-ui, sans-serif';
    const prefix = signoffPrefix(gift.signoff);
    ctx.fillText(
      prefix ? `${prefix}, ${gift.senderName}` : gift.senderName,
      width / 2,
      1160,
    );

    // brand footer chip
    ctx.globalAlpha = 0.85;
    roundRect(ctx, width / 2 - 160, 1204, 320, 40, 20);
    ctx.fillStyle = night ? 'rgba(15,26,52,0.6)' : 'rgba(255,251,254,0.7)';
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = night ? '#b9c9dc' : '#5a6b78';
    ctx.font = '700 18px Nunito, system-ui, sans-serif';
    ctx.fillText('Маленькое новогоднее чудо', width / 2, 1230);

    if (t < 1) {
      raf = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(raf);
      if (recorder.state === 'recording') {
        recorder.requestData();
        recorder.stop();
      }
      stream.getTracks().forEach((tr) => tr.stop());
    }
  };

  recorder.start(100);
  if (sound) {
    // Same story as the recipient sees: open, light, name / greeting / message / signature.
    const { engine } = sound;
    engine.startMusic(0.6);
    engine.sfx.open(0);
    engine.sfx.light(1.1);
    [0.38, 0.52, 0.68].forEach((p, i) => engine.sfx.line(i, p * (durationMs / 1000)));
    engine.sfx.done(0.82 * (durationMs / 1000));
    window.setTimeout(() => engine.stopMusic(1), durationMs - 1100);
  }
  raf = requestAnimationFrame(draw);
  return done;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lineHeight;
}

/** Draws text that may contain line breaks; an empty line adds a half-line gap. */
function wrapParagraphs(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): void {
  let yy = y;
  for (const paragraph of text.split('\n')) {
    if (!paragraph.trim()) {
      yy += lineHeight / 2;
      continue;
    }
    yy = wrapText(ctx, paragraph, x, yy, maxWidth, lineHeight);
  }
}

export function extensionForMime(mimeType: string): string {
  if (mimeType.includes('mp4')) return 'mp4';
  return 'webm';
}

export async function saveOrShareVideo(
  blob: Blob,
  filename: string,
): Promise<'shared' | 'downloaded' | 'failed'> {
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
        return 'shared';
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
