import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mountClinicalPortal, renderClinicalPortalHtml } from '../portalApp.ts';

describe('examples/clinical-portal portalApp', () => {
  it('returns safely on null root element and re-exports renderClinicalPortalHtml', () => {
    assert.doesNotThrow(() => mountClinicalPortal(null));
    assert.equal(typeof renderClinicalPortalHtml, 'function');
  });
});
