import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_RESET_CSS } from '../baseResetCss.ts';

describe('app-boot/styles BASE_RESET_CSS', () => {
  it('contains RFC-005 reset, accessibility, and motion/forced-colors rules without vendor leakage', () => {
    for (const token of [
      'box-sizing: border-box',
      'overflow-x: clip',
      'text-wrap: balance',
      'text-wrap: pretty',
      ':focus:not(:focus-visible)',
      ':focus-visible',
      '@media (prefers-reduced-motion: reduce)',
      '@media (forced-colors: active)',
      '.sr-only',
      '.skip-link',
      'var(--bos-',
    ]) {
      assert.ok(BASE_RESET_CSS.includes(token), `Missing expected CSS token: ${token}`);
    }

    assert.equal(/openclient|jellyfin|sbc-/i.test(BASE_RESET_CSS), false);
  });
});
