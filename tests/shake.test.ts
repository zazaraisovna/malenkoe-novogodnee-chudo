import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ShakeMeter, shakeDelta } from '../src/interaction/shake.ts';

/** Simulates a wiggle: `amp` px strokes at `hz` strokes per second for `seconds`. */
function wiggle(meter: ShakeMeter, amp: number, hz: number, seconds: number, t0 = 1000) {
  const stepMs = 16;
  let x = 0;
  let dir = 1;
  const strokeMs = 1000 / hz;
  let sinceFlip = 0;
  let reversals = 0;
  for (let t = 0; t < seconds * 1000; t += stepMs) {
    x += (dir * amp * stepMs) / strokeMs;
    sinceFlip += stepMs;
    if (sinceFlip >= strokeMs) {
      dir = -dir;
      sinceFlip = 0;
    }
    const r = meter.push(x, 0, t0 + t);
    if (r.reversal) reversals++;
    if (meter.energy >= 1) return { done: true, at: t, reversals };
  }
  return { done: false, at: seconds * 1000, reversals };
}

test('a vigorous wiggle opens the gift within a few seconds', () => {
  const meter = new ShakeMeter();
  const res = wiggle(meter, 60, 5, 5);
  assert.ok(res.done, 'energy should reach 1');
  assert.ok(res.at < 3500, `took ${res.at}ms`);
});

test('slow dragging back and forth does not open the gift', () => {
  const meter = new ShakeMeter();
  const res = wiggle(meter, 60, 0.8, 8);
  assert.equal(res.done, false);
});

test('tiny jitter (a finger resting on the screen) does not count', () => {
  const meter = new ShakeMeter();
  const res = wiggle(meter, 4, 10, 6);
  assert.equal(res.done, false);
  assert.ok(meter.energy < 0.1);
});

test('energy decays when the shaking stops', () => {
  const meter = new ShakeMeter();
  wiggle(meter, 60, 5, 0.8);
  const before = meter.energy;
  assert.ok(before > 0.2);
  assert.ok(meter.peek(1000 + 800 + 1500) < before);
});

test('device impulses fill the meter and are capped at 1', () => {
  const meter = new ShakeMeter();
  let t = 0;
  for (let i = 0; i < 10; i++) meter.addImpulse(0.24, (t += 120));
  assert.equal(meter.energy, 1);
});

test('shakeDelta: walking is small, shaking is large', () => {
  assert.ok(shakeDelta({ x: 0, y: 9.8, z: 0 }, { x: 1, y: 10.5, z: 0.5 }) < 6);
  assert.ok(shakeDelta({ x: 12, y: -8, z: 9 }, { x: -14, y: 10, z: -6 }) > 22);
});
