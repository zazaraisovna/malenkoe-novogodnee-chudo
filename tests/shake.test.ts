import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MotionShakeDetector, ShakeMeter, shakeDelta } from '../src/interaction/shake.ts';

const FRAME = 16; // ms, ~60 Hz pointer events

/** Runs a pointer path until the meter is full or time runs out. */
function simulate(
  meter: ShakeMeter,
  seconds: number,
  point: (tMs: number) => [number, number],
  t0 = 1000,
) {
  for (let t = 0; t <= seconds * 1000; t += FRAME) {
    const [x, y] = point(t);
    meter.push(x, y, t0 + t);
    if (meter.energy >= 1) return { done: true, at: t };
  }
  return { done: false, at: seconds * 1000 };
}

const triangle = (amp: number, hz: number) => (t: number) => {
  const phase = (t / 1000) * hz;
  const f = phase - Math.floor(phase);
  return [(f < 0.5 ? f * 2 : 2 - f * 2) * amp, 0] as [number, number];
};

test('back-and-forth shaking opens the gift in about 1-3 seconds', () => {
  const res = simulate(new ShakeMeter(), 6, triangle(60, 3)); // 60 px strokes, 6 strokes/s
  assert.ok(res.done);
  assert.ok(res.at > 800 && res.at < 3000, `took ${res.at}ms`);
});

test('shaking up and down works too', () => {
  const t = triangle(60, 3);
  const res = simulate(new ShakeMeter(), 6, (ms) => [0, t(ms)[0]]);
  assert.ok(res.done);
});

test('circular motion works too', () => {
  const res = simulate(new ShakeMeter(), 6, (t) => {
    const a = (t / 1000) * 3 * 2 * Math.PI; // 3 turns per second
    return [30 * Math.cos(a), 30 * Math.sin(a)];
  });
  assert.ok(res.done);
});

test('slow dragging does not open the gift', () => {
  const res = simulate(new ShakeMeter(), 10, triangle(200, 0.4));
  assert.equal(res.done, false);
});

test('one big fast swipe does not open the gift on its own', () => {
  const meter = new ShakeMeter();
  const res = simulate(meter, 0.15, (t) => [(t / 150) * 400, 0]); // 400 px in 150 ms
  assert.equal(res.done, false);
  assert.ok(meter.energy < 0.4);
});

test('a finger resting on the screen (tiny jitter) does not count', () => {
  const res = simulate(new ShakeMeter(), 6, triangle(4, 10));
  assert.equal(res.done, false);
});

test('energy decays when the shaking stops', () => {
  const meter = new ShakeMeter();
  simulate(meter, 0.7, triangle(60, 3));
  const before = meter.energy;
  assert.ok(before > 0.2);
  assert.ok(meter.peek(1000 + 700 + 1500) < before);
});

test('feedback ticks fire while shaking', () => {
  const meter = new ShakeMeter();
  let ticks = 0;
  const f = triangle(60, 3);
  for (let t = 0; t < 1000; t += FRAME) if (meter.push(f(t)[0], 0, 1000 + t).tick) ticks++;
  assert.ok(ticks >= 6, `only ${ticks} ticks`);
});

test('device impulses fill the meter and are capped at 1', () => {
  const meter = new ShakeMeter();
  let t = 0;
  for (let i = 0; i < 10; i++) meter.addImpulse(0.24, (t += 120));
  assert.equal(meter.energy, 1);
});

// ---- phone shake detection (devicemotion) ------------------------------------

/** Counts detections for a sine movement on one axis, sampled like a phone sensor. */
function motionHits(amp: number, hz: number, sampleMs: number, seconds = 2, gravity = 9.8) {
  const det = new MotionShakeDetector();
  let hits = 0;
  for (let t = 0; t < seconds * 1000; t += sampleMs) {
    const x = amp * Math.sin((2 * Math.PI * hz * t) / 1000);
    if (det.push({ x, y: gravity, z: 0 }, t)) hits++;
  }
  return hits;
}

test('a real shake is detected at 60 Hz and at 20 Hz sensor rates', () => {
  for (const sampleMs of [16, 50]) {
    assert.ok(motionHits(12, 4, sampleMs) >= 4, `sample ${sampleMs}ms`);
  }
});

test('even a moderate shake is detected', () => {
  assert.ok(motionHits(8, 4, 16) >= 3);
});

test('walking, waving gently and a phone at rest are not detected', () => {
  assert.equal(motionHits(3, 2, 16), 0, 'walking');
  assert.equal(motionHits(4, 1.5, 16), 0, 'gentle wave');
  assert.equal(motionHits(0.2, 6, 16), 0, 'sensor noise');
});

test('shakeDelta adds up all three axes', () => {
  assert.equal(shakeDelta({ x: 0, y: 0, z: 0 }, { x: 1, y: -2, z: 3 }), 6);
});
