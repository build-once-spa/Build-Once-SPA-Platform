import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ABAC_PRINCIPALS } from '#portal/features/abac/index';
import { createInitialPortalProof } from '../portalAppHelpers.ts';
import { INSTITUTION_MOUNTS, SYNTHETIC_INTAKE_CASES } from '#portal/shared/data/portalData';
import { renderClinicalPortalHtml } from '../portalRender.ts';

describe('examples/clinical-portal portalRender', () => {
  it('renders complete clinical portal HTML shell with mount switcher, ABAC simulator, and cost model', () => {
    const mount = INSTITUTION_MOUNTS[0];
    const principal = ABAC_PRINCIPALS[0];
    assert.ok(mount && principal);

    const html = renderClinicalPortalHtml({
      activeMount: mount,
      resolvedBasePath: '/',
      browserPathname: '/hospital-north/cases',
      assetUrl: '/hospital-north/assets/clinical-portal.js',
      previewUnlocked: false,
      abacViewMode: 'sky-high-admin',
      activePrincipal: principal,
      versionSha: 'abc12345',
      cases: SYNTHETIC_INTAKE_CASES,
      auditLog: [],
      suiteSummary: '',
      networkProof: createInitialPortalProof('/'),
      calcTenants: 4,
      calcSeats: 10,
    });

    assert.ok(html.includes(mount.name));
    assert.ok(html.includes('id="subpath-proof"'));
    assert.ok(html.includes('id="abac-proof-results"'));
    assert.ok(html.includes('id="cost-model"'));
  });
});
