import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateSync } from 'fflate';
import {
  createBlankGift,
  decodeGiftPayload,
  encodeGiftPayload,
  normalizeGift,
} from '../src/gift/encode.ts';

function validGift() {
  return {
    ...createBlankGift(),
    recipientName: 'Маша',
    senderName: 'Аня',
    message: 'Пусть год будет тёплым.\nС Новым годом!',
    signoff: 'warm' as const,
    style: 'pink' as const,
    world: 'tree-gifts' as const,
  };
}

test('payload round-trips, including Cyrillic and line breaks', () => {
  const gift = validGift();
  const decoded = decodeGiftPayload(encodeGiftPayload(gift));
  assert.ok(decoded);
  assert.equal(decoded.recipientName, 'Маша');
  assert.equal(decoded.message, gift.message);
  assert.equal(decoded.signoff, 'warm');
  assert.equal(decoded.style, 'pink');
  assert.equal(decoded.world, 'tree-gifts');
});

test('payload uses only URL-safe characters', () => {
  assert.match(encodeGiftPayload(validGift()), /^[A-Za-z0-9_-]+$/);
});

test('links created before signoff existed still open (default: love)', () => {
  const { signoff: _omit, ...legacy } = validGift();
  const gift = normalizeGift(legacy);
  assert.ok(gift);
  assert.equal(gift.signoff, 'love');
});

test('unknown style / world / signoff fall back to defaults', () => {
  const gift = normalizeGift({
    ...validGift(),
    style: 'x' as never,
    world: 'y' as never,
    signoff: 'z' as never,
  });
  assert.ok(gift);
  assert.equal(gift.style, 'classic');
  assert.equal(gift.world, 'cozy-house');
  assert.equal(gift.signoff, 'love');
});

test('rejects gifts with a missing name or message', () => {
  assert.equal(normalizeGift({ ...validGift(), message: '  ' }), null);
  assert.equal(normalizeGift({ ...validGift(), recipientName: '' }), null);
});

test('garbage payloads return null instead of throwing', () => {
  assert.equal(decodeGiftPayload('%%%'), null);
  assert.equal(decodeGiftPayload('e30'), null); // "{}"
});

test('crafted HTML in a link is kept as text (escaping happens on output)', () => {
  const evil = { ...validGift(), recipientName: '<script>alert(1)</script>' };
  const decoded = decodeGiftPayload(encodeGiftPayload(evil));
  assert.ok(decoded);
  assert.ok(decoded.recipientName.length <= 40);
});

// ---- compact link format -------------------------------------------------

/** What the app produced before the compact format existed. */
function legacyPayload(gift: unknown): string {
  return Buffer.from(JSON.stringify(gift), 'utf8').toString('base64url');
}

test('old (JSON) links still open', () => {
  const gift = validGift();
  const decoded = decodeGiftPayload(legacyPayload(gift));
  assert.ok(decoded);
  assert.equal(decoded.recipientName, 'Маша');
  assert.equal(decoded.message, gift.message);
  assert.equal(decoded.world, 'tree-gifts');
});

test('new links are much shorter than old ones', () => {
  const gift = {
    ...validGift(),
    message:
      'Мария, спасибо за этот год рядом. Желаю тебе тепла, лёгкости и маленьких чудес каждый день. Пусть всё задуманное сбудется!',
  };
  const oldLen = legacyPayload(gift).length;
  const newLen = encodeGiftPayload(gift).length;
  assert.ok(newLen < oldLen * 0.5, `${newLen} vs ${oldLen}`);
});

test('all style / world / decoration / signoff combinations survive the round trip', () => {
  for (const style of ['classic', 'pink', 'blue', 'night'] as const)
    for (const world of ['cozy-house', 'tree-gifts', 'fairy-clearing'] as const)
      for (const signoff of ['love', 'warm', 'respect', 'plain'] as const)
        for (let bits = 0; bits < 16; bits++) {
          const gift = {
            ...validGift(),
            style,
            world,
            signoff,
            decorations: {
              stars: Boolean(bits & 1),
              snowflakes: Boolean(bits & 2),
              garland: Boolean(bits & 4),
              smallGifts: Boolean(bits & 8),
            },
          };
          const back = decodeGiftPayload(encodeGiftPayload(gift));
          assert.ok(back);
          assert.equal(back.style, style);
          assert.equal(back.world, world);
          assert.equal(back.signoff, signoff);
          assert.deepEqual(back.decorations, gift.decorations);
        }
});

test('emoji, quotes, ampersands and line breaks round-trip unchanged', () => {
  const gift = { ...validGift(), message: 'Том & Джерри "вместе" 🎄✨\n\nС НГ!' };
  const back = decodeGiftPayload(encodeGiftPayload(gift));
  assert.ok(back);
  assert.equal(back.message, gift.message);
});

test('a maximum-size gift (4-byte characters) still decodes', () => {
  const gift = {
    ...validGift(),
    recipientName: '🎄'.repeat(40),
    senderName: '🎅'.repeat(40),
    message: '❄'.repeat(140) + '🎁'.repeat(140),
  };
  const back = decodeGiftPayload(encodeGiftPayload(gift));
  assert.ok(back);
  assert.equal(Array.from(back.message).length, 280);
});

test('a decompression bomb is rejected, not expanded in memory', () => {
  const bomb = deflateSync(new Uint8Array(20_000_000)); // 20 MB of zeros, ~20 KB deflated
  const payload = Buffer.concat([Buffer.from([3]), Buffer.from(bomb)]).toString('base64url');
  const started = Date.now();
  assert.equal(decodeGiftPayload(payload.slice(0, 7000)), null);
  assert.ok(Date.now() - started < 1000);
});

test('truncated, oversized and unknown-format payloads return null', () => {
  const good = encodeGiftPayload(validGift());
  assert.equal(decodeGiftPayload(good.slice(0, 12)), null);
  assert.equal(decodeGiftPayload('A'.repeat(9000)), null);
  assert.equal(decodeGiftPayload(Buffer.from([9, 1, 2, 3]).toString('base64url')), null);
  assert.equal(decodeGiftPayload(''), null);
});
