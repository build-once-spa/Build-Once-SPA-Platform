import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEMO_CINEMA_TOKEN_STYLES, resolveInitialDemoThemePresetId } from '../demoThemePresets.ts';

describe('demoThemePresets', () => {
  it('exports cinema token styles and resolves a valid default WCAG AA preset ID', () => {
    assert.ok(DEMO_CINEMA_TOKEN_STYLES.includes('.demo-devtools-dock'));
    assert.equal(resolveInitialDemoThemePresetId(), 'midnight-cinema');
  });
});
