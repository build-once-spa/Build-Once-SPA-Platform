import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEMO_OBSIDIAN_SHELL_CSS } from '../demoObsidianShellCss.ts';

describe('examples/shared/theme demoObsidianShellCss', () => {
  it('exports shared obsidian tokens, navigation, drawer, panel, and diff rules', () => {
    for (const token of [
      '--bg: #090a0f',
      '--accent: #10b981',
      '.skip-link',
      '.topbar',
      '.mobile-drawer',
      '.panel',
      '.diff-grid',
    ]) {
      assert.ok(DEMO_OBSIDIAN_SHELL_CSS.includes(token), `expected ${token}`);
    }
  });
});
