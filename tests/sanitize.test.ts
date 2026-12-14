import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeHtml, sanitizeText } from '../src/gift/sanitize.ts';

test('keeps what the person typed (no lossy replacement)', () => {
  assert.equal(sanitizeText('Том & Джерри "вместе"', 40), 'Том & Джерри "вместе"');
});

test('single line mode collapses whitespace and line breaks', () => {
  assert.equal(sanitizeText('  Маша \n\n  Иванова ', 40), 'Маша Иванова');
});

test('multiline mode keeps line breaks, at most one empty line in a row', () => {
  assert.equal(
    sanitizeText('Привет!\r\n\r\n\r\n\r\nС Новым годом!', 280, { multiline: true }),
    'Привет!\n\nС Новым годом!',
  );
});

test('strips control characters', () => {
  assert.equal(sanitizeText('a\u0000b\u0007c', 10), 'abc');
});

test('truncates by code points, never cutting an emoji in half', () => {
  assert.equal(sanitizeText('🎄🎄🎄', 2), '🎄🎄');
});

test('escapeHtml neutralises markup', () => {
  assert.equal(
    escapeHtml('<img src=x onerror="a()">'),
    '&lt;img src=x onerror=&quot;a()&quot;&gt;',
  );
});
