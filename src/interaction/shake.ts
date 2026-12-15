/**
 * "Shake to open": a pointer wiggle (finger / mouse) or a real phone shake
 * fills an energy meter; at 1 the gift opens.
 */

export interface ShakeOptions {
  /** Minimum distance (px) of one stroke to count as a shake. */
  minRun: number;
  /** Minimum stroke speed (px per ms). Slow dragging must not open the gift. */
  minSpeed: number;
  /** Energy added per full stroke reversal. */
  gain: number;
  /** Energy lost per second. */
  decayPerSec: number;
}

export const DEFAULT_SHAKE: ShakeOptions = {
  minRun: 18,
  minSpeed: 0.2,
  gain: 0.2,
  decayPerSec: 0.35,
};

export class ShakeMeter {
  energy = 0;
  private opts: ShakeOptions;
  private lastX = 0;
  private lastY = 0;
  private lastT = 0;
  private dir = 0;
  private run = 0;
  private runStart = 0;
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

  /** Feed a pointer position; `reversal` is true when a real shake stroke was counted. */
  push(x: number, y: number, t: number): { energy: number; reversal: boolean } {
    this.decay(t);
    let reversal = false;
    if (this.hasPoint) {
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      const axis = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
      if (Math.abs(axis) >= 1) {
        const dir = axis > 0 ? 1 : -1;
        if (this.dir === 0) {
          this.dir = dir;
          this.run = Math.abs(axis);
          this.runStart = t;
        } else if (dir === this.dir) {
          this.run += Math.abs(axis);
        } else {
          const duration = Math.max(1, t - this.runStart);
          if (this.run >= this.opts.minRun && this.run / duration >= this.opts.minSpeed) {
            this.energy = Math.min(1, this.energy + this.opts.gain * Math.min(1.5, this.run / 50));
            reversal = true;
          }
          this.dir = dir;
          this.run = Math.abs(axis);
          this.runStart = t;
        }
      }
    }
    this.lastX = x;
    this.lastY = y;
    this.hasPoint = true;
    return { energy: this.energy, reversal };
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
    this.dir = 0;
    this.run = 0;
  }
}

/** Sum of per-axis acceleration change between two motion events (m/s²). */
export function shakeDelta(
  prev: { x: number; y: number; z: number },
  cur: { x: number; y: number; z: number },
): number {
  return Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y) + Math.abs(cur.z - prev.z);
}

/** Device motion varies by browser and sensor rate; use a moderate threshold and
 * smooth several samples so Android's noisier/less frequent events still count. */
export const SHAKE_DELTA = 12;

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
  let prev: { x: number; y: number; z: number } | null = null;
  let lastShake = 0;
  let strength = 0;
  const handler = (event: DeviceMotionEvent) => {
    const a = event.accelerationIncludingGravity;
    if (!a || a.x == null || a.y == null || a.z == null) return;
    const cur = { x: a.x, y: a.y, z: a.z };
    const now = performance.now();
    const delta = prev ? shakeDelta(prev, cur) : 0;
    // Integrate consecutive moderate jolts; a single threshold crossing is
    // unreliable on devices that report motion at a low sampling rate.
    strength = Math.max(0, strength - (now - lastShake) * 0.008) + delta;
    if (strength > SHAKE_DELTA && now - lastShake > 140) {
      lastShake = now;
      strength = 0;
      onShake();
    }
    prev = cur;
  };
  window.addEventListener('devicemotion', handler);
  return () => window.removeEventListener('devicemotion', handler);
}
