import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PNL_ICONS, bindPnlMobileDrawer, bindPnlRovingTablists } from '../pnlInteractions.ts';

describe('examples/pnl-explorer pnlInteractions', () => {
  it('provides monochrome SVG icons and keyboard/drawer helpers', () => {
    assert.ok(PNL_ICONS['trend']?.includes('<svg'));
    assert.ok(PNL_ICONS['zap']?.includes('<svg'));
    assert.equal(typeof bindPnlRovingTablists, 'function');
    assert.equal(typeof bindPnlMobileDrawer, 'function');
  });
});
