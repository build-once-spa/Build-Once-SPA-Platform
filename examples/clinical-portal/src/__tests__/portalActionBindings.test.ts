import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bindPortalActionControls, buildLiveBrowserPath } from '../portalActionBindings.ts';

describe('examples/clinical-portal portalActionBindings', () => {
  it('builds live browser subpath URLs anchored to host base path and exports control binder', () => {
    assert.equal(buildLiveBrowserPath('/', '/hospital-north'), '/hospital-north/cases');
    assert.equal(buildLiveBrowserPath('/clinical-portal/', '/clinic-west'), '/clinical-portal/clinic-west/cases');
    assert.equal(typeof bindPortalActionControls, 'function');
  });
});
