import assert from 'node:assert/strict';
import { test } from 'node:test';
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
