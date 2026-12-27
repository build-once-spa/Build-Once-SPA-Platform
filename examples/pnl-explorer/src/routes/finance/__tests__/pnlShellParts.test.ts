import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PNL_TOUR_STEPS, renderPnlTopbar } from '../pnlShellParts.ts';

describe('examples/pnl-explorer pnlShellParts', () => {
  it('defines 3 tour steps and renders topbar with mobile nav drawer', () => {
    assert.equal(PNL_TOUR_STEPS.length, 3);
    const html = renderPnlTopbar(false);
    assert.ok(html.includes('Global PnL &amp; Forecast Explorer'));
    assert.ok(html.includes('id="mobile-nav-drawer"'));
  });
});
