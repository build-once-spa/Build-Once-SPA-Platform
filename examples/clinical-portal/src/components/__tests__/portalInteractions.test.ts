import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PORTAL_ICONS,
  bindMobileDrawer,
  bindPortalCalculator,
  bindRovingTablists,
} from '../portalInteractions.ts';

describe('examples/clinical-portal portalInteractions', () => {
  it('exports monochrome chrome SVG icons and interaction binders', () => {
    assert.ok(PORTAL_ICONS['shield']?.includes('<svg'));
    assert.ok(PORTAL_ICONS['check']?.includes('<svg'));
    assert.equal(typeof bindRovingTablists, 'function');
    assert.equal(typeof bindMobileDrawer, 'function');
    assert.equal(typeof bindPortalCalculator, 'function');
  });
});
