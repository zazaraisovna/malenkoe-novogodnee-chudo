import { createEngine, getAudioContextCtor, type SoundEngine } from './engine';

const KEY = 'mnch:muted';

let engine: SoundEngine | null = null;
let muted = readMuted();
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

function applyVolume(): void {
  engine?.setVolume(muted ? 0 : 1);
}

/** Must be called from a user gesture (tap / click) — browsers block audio before that. */
function unlock(): void {
  if (!engine) {
    try {
      const Ctor = getAudioContextCtor();
      if (!Ctor) return;
      const ctx = new Ctor();
      engine = createEngine(ctx, ctx.destination);
      applyVolume();
    } catch {
      engine = null;
      return;
    }
  }
  const ctx = engine.ctx as AudioContext;
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
}

function setMuted(value: boolean): void {
  muted = value;
  try {
    localStorage.setItem(KEY, value ? '1' : '0');
  } catch {
    /* private mode — the choice just is not remembered */
  }
  applyVolume();
  listeners.forEach((fn) => fn());
}

// Save battery: pause the audio clock while the tab is hidden.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    const ctx = engine?.ctx as AudioContext | undefined;
    if (!ctx) return;
    if (document.hidden) void ctx.suspend().catch(() => undefined);
    else void ctx.resume().catch(() => undefined);
  });
}

export const audio = {
  unlock,
  isMuted: () => muted,
  setMuted,
  toggleMuted: () => setMuted(!muted),
  onChange(fn: () => void): void {
    listeners.add(fn);
  },
  tap: () => engine?.sfx.tap(),
  select: () => engine?.sfx.select(),
  tinkle: () => engine?.sfx.tinkle(),
  open: () => engine?.sfx.open(),
  light: () => engine?.sfx.light(),
  line: (index: number) => engine?.sfx.line(index),
  done: () => engine?.sfx.done(),
  startMusic: (fadeIn?: number) => engine?.startMusic(fadeIn),
  stopMusic: (fadeOut?: number) => engine?.stopMusic(fadeOut),
};
