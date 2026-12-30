import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createPortalBootPipeline,
  createPortalRouter,
  mountClinicalPortal,
  renderClinicalPortalHtml,
} from '../portalApp.ts';

describe('examples/clinical-portal portalApp', () => {
  it('returns safely on null root element and re-exports renderClinicalPortalHtml', async () => {
    await assert.doesNotReject(() => mountClinicalPortal(null));
    assert.equal(typeof renderClinicalPortalHtml, 'function');
    assert.equal(typeof createPortalBootPipeline, 'function');
  });

  it('redirects unmatched routes via beforeNavigate guard and preserves valid mount routes', () => {
    const router = createPortalRouter({
      location: { protocol: 'https:', pathname: '/' },
    });

    const initial = router.resolveCurrent();
    assert.equal(initial.path, '/');

    const redirected = router.navigate(initial.path, { replace: true });
    assert.equal(redirected.path, '/hospital-north/cases');
    assert.equal(redirected.matched?.view, 'hospital-north');

    const clinic = router.navigate('/clinic-west/cases');
    assert.equal(clinic.path, '/clinic-west/cases');
    assert.equal(clinic.matched?.view, 'clinic-west');

    const unknown = router.navigate('/non-existent-route');
    assert.equal(unknown.path, '/hospital-north/cases');
  });
});
