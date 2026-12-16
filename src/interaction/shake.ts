/**
 * "Shake to open": a pointer wiggle (finger / mouse) or a real phone shake
 * fills an energy meter; at 1 the gift opens.
 */

export interface ShakeOptions {
  /** Pointer speed (px per ms) below which movement is a drag, not a shake. */
  minSpeed: number;
  /** Fast pointer travel (px) that is worth 1.0 energy. */
  pxPerEnergy: number;
  /** Energy cap per second, so one big swipe cannot open the gift. */
  maxRatePerSec: number;
  /** Energy lost per second. */
  decayPerSec: number;
  /** Distance (px) between feedback ticks (sound / vibration). */
  tickPx: number;
}

export const DEFAULT_SHAKE: ShakeOptions = {
  minSpeed: 0.22,
  pxPerEnergy: 330,
  maxRatePerSec: 1.25,
  decayPerSec: 0.35,
  tickPx: 38,
};

/**
 * Any fast movement counts: back-and-forth, up-and-down, circles.
 * Slow dragging adds nothing, and the per-second cap means it always takes
 * about a second of sustained shaking to open the gift.
 */
export class ShakeMeter {
  energy = 0;
  private opts: ShakeOptions;
  private lastX = 0;
  private lastY = 0;
  private lastPointT = 0;
  private lastT = 0;
  private tickDist = 0;
  private hasPoint = false;

  constructor(opts: Partial<ShakeOptions> = {}) {
    this.opts = { ...DEFAULT_SHAKE, ...opts };
  }

  private decay(t: number): void {
    if (this.lastT > 0 && t > this.lastT) {
      this.energy = Math.max(0, this.energy - ((t - this.lastT) / 1000) * this.opts.decayPerSec);
    }
    this.lastT = t;
  }

  /** Current energy 0..1, decayed up to time `t` (ms). */
  peek(t: number): number {
    this.decay(t);
    return this.energy;
  }

  /** Feed a pointer position; `tick` is true every few dozen px of real shaking. */
  push(x: number, y: number, t: number): { energy: number; tick: boolean } {
    this.decay(t);
    let tick = false;
    if (this.hasPoint) {
      const dist = Math.hypot(x - this.lastX, y - this.lastY);
      const dt = Math.max(1, t - this.lastPointT);
      if (dist >= 0.5 && dist / dt >= this.opts.minSpeed) {
        const cap = (this.opts.maxRatePerSec * Math.min(dt, 100)) / 1000;
        this.energy = Math.min(1, this.energy + Math.min(dist / this.opts.pxPerEnergy, cap));
        this.tickDist += dist;
        if (this.tickDist >= this.opts.tickPx) {
          this.tickDist = 0;
          tick = true;
        }
      }
    }
    this.lastX = x;
    this.lastY = y;
    this.lastPointT = t;
    this.hasPoint = true;
    return { energy: this.energy, tick };
  }

  /** Adds energy directly (device shake). */
  addImpulse(amount: number, t: number): number {
    this.decay(t);
    this.energy = Math.min(1, this.energy + amount);
    return this.energy;
  }

  /** Call when the finger / mouse button is released. */
  endStroke(): void {
    this.hasPoint = false;
    this.tickDist = 0;
  }
}

/** Sum of per-axis acceleration change between two samples (m/s²). */
export function shakeDelta(
  prev: { x: number; y: number; z: number },
  cur: { x: number; y: number; z: number },
): number {
  return Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y) + Math.abs(cur.z - prev.z);
}

/**
 * Walking and tilting stay under ~10 m/s² over 160 ms; a real shake swings 15-30.
 * Sensors report every ~16 ms, so neighbouring samples differ too little: each new
 * sample is compared with everything in the last 160 ms instead.
 */
export const SHAKE_DELTA = 14;
const WINDOW_MS = 160;
const MIN_GAP_MS = 90;

export class MotionShakeDetector {
  private history: { t: number; x: number; y: number; z: number }[] = [];
  private lastShake = -Infinity;

  /** Returns true when this sample completes a shake movement. */
  push(sample: { x: number; y: number; z: number }, t: number): boolean {
    this.history.push({ t, ...sample });
    while (this.history.length > 0 && t - this.history[0]!.t > WINDOW_MS) this.history.shift();
    let maxDelta = 0;
    for (const h of this.history) maxDelta = Math.max(maxDelta, shakeDelta(h, sample));
    if (maxDelta > SHAKE_DELTA && t - this.lastShake > MIN_GAP_MS) {
      this.lastShake = t;
      return true;
    }
    return false;
  }
}

type MotionCtor = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

/** iOS 13+ asks for permission, and only from a user gesture. */
export function motionNeedsPermission(): boolean {
  if (typeof DeviceMotionEvent === 'undefined') return false;
  return typeof (DeviceMotionEvent as MotionCtor).requestPermission === 'function';
}

export async function requestMotionAccess(): Promise<boolean> {
  if (typeof DeviceMotionEvent === 'undefined') return false;
  const ctor = DeviceMotionEvent as MotionCtor;
  if (typeof ctor.requestPermission !== 'function') return true;
  try {
    return (await ctor.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

/** Calls `onShake` for each strong device movement. Returns an unsubscribe function. */
export function watchDeviceShake(onShake: () => void): () => void {
  const detector = new MotionShakeDetector();
  const handler = (event: DeviceMotionEvent) => {
    const a = event.accelerationIncludingGravity;
    if (!a || a.x == null || a.y == null || a.z == null) return;
    if (detector.push({ x: a.x, y: a.y, z: a.z }, performance.now())) onShake();
  };
  window.addEventListener('devicemotion', handler);
  return () => window.removeEventListener('devicemotion', handler);
}
