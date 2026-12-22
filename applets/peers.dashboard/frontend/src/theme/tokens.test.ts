import assert from 'node:assert/strict';
import { test } from 'node:test';

import { color, radius, space, statusTone, typography } from './tokens.ts';

test('tokens expose the north-star pine accent and neutral canvas', () => {
  assert.equal(color.accent, '#2f6a50');
  assert.equal(color.canvas, '#f4f5f4');
  assert.equal(color.surface, '#ffffff');
  assert.equal(color.text, '#171a1c');
});

test('tokens keep semantic colors independent from brand pine', () => {
  assert.notEqual(color.success, color.accent);
  assert.equal(color.danger, '#c0392f');
  assert.ok(color.successSubtle.startsWith('#'));
  assert.ok(color.dangerSubtle.startsWith('#'));
});

test('spacing and radius scales are non-empty px values', () => {
  for (const value of Object.values(space)) assert.match(value, /^\d+px$/);
  assert.equal(radius.md, '11px');
  assert.equal(radius.xl, '20px');
  assert.equal(radius.full, '999px');
});

test('status tone map covers all four tones with paired bg/text', () => {
  for (const tone of ['active', 'warn', 'danger', 'neutral'] as const) {
    assert.ok(statusTone[tone].bg);
    assert.ok(statusTone[tone].text);
  }
});

test('typography provides a CJK-capable font stack', () => {
  assert.match(typography.fontFamily, /PingFang SC/);
  assert.equal(typography.body, '14px');
});
