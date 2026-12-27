import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ABAC_PRINCIPALS } from '../abacPrincipals.ts';
import { evaluateAbacAccess } from '../abacSimulator.ts';
import { renderIsolatedRoleView, renderSkyHighView } from '../abacViews.ts';
import { SYNTHETIC_INTAKE_CASES } from '#portal/shared/data/portalData';

describe('examples/clinical-portal abacViews', () => {
  it('renders Sky-High admin view and Isolated role view with inline verdict banner', () => {
    const admin = ABAC_PRINCIPALS[0];
    const northCoord = ABAC_PRINCIPALS.find((p) => p.id === 'north-coord');
    const targetCase = SYNTHETIC_INTAKE_CASES[0];
    assert.ok(admin && northCoord && targetCase);

    const sky = renderSkyHighView({
      viewMode: 'sky-high-admin',
      activePrincipal: admin,
      cases: SYNTHETIC_INTAKE_CASES,
      auditLog: [],
      suiteSummary: '',
    });
    assert.ok(sky.includes('Isolate as Role'));

    const decision = evaluateAbacAccess(northCoord, targetCase, 'GetItem');
    const isolated = renderIsolatedRoleView({
      viewMode: 'isolated-role',
      activePrincipal: northCoord,
      activeMountId: 'hospital-north',
      cases: SYNTHETIC_INTAKE_CASES,
      auditLog: [decision],
      suiteSummary: '',
    });
    assert.ok(isolated.includes('id="abac-last-verdict"'));
    assert.ok(isolated.includes('Attempt Cross-Tenant Read'));
  });
});
