import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEMO_THEME_STORAGE_KEY,
  applyDemoTheme,
  ensureHeadStylesheet,
  getDemoThemeIcon,
  renderDemoThemeToggleButton,
  resolveInitialDemoTheme,
  toggleDemoTheme,
} from '../demoTheme.ts';

describe('examples/shared demoTheme', () => {
  it('resolves, applies, toggles themes, and renders accessible toggle button HTML', () => {
    assert.equal(DEMO_THEME_STORAGE_KEY, 'bos-demo-theme');
    assert.equal(resolveInitialDemoTheme(), 'dark');
    assert.equal(applyDemoTheme('light'), 'light');
    assert.equal(toggleDemoTheme(), 'light');
    assert.ok(getDemoThemeIcon('dark').includes('<svg'));
    assert.ok(getDemoThemeIcon('light').includes('<svg'));

    const btnHtml = renderDemoThemeToggleButton('light');
    assert.ok(btnHtml.includes('aria-pressed="true"'));
    ensureHeadStylesheet('id', 'body{}');
  });
});
