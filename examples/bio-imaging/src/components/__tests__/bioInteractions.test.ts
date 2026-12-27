import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BIO_ICONS, bindBioMobileDrawer, bindBioRovingTablists } from '../bioInteractions.ts';

describe('examples/bio-imaging bioInteractions', () => {
  it('provides monochrome SVG icons and tablist/drawer binders', () => {
    assert.ok(BIO_ICONS['dna']?.includes('<svg'));
    assert.ok(BIO_ICONS['sliders']?.includes('<svg'));
    assert.equal(typeof bindBioRovingTablists, 'function');
    assert.equal(typeof bindBioMobileDrawer, 'function');
  });
});
