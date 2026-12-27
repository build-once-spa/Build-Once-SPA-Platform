import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ABAC_PRINCIPALS } from '../abacPrincipals.ts';
import { renderAbacSimulatorSection } from '../abacRender.ts';
import { SYNTHETIC_INTAKE_CASES } from '#portal/shared/data/portalData';

describe('examples/clinical-portal abacRender', () => {
  it('renders Sky-High and Isolated ABAC simulator views', () => {
    const admin = ABAC_PRINCIPALS[0];
    assert.ok(admin);

    const skyHtml = renderAbacSimulatorSection({
      viewMode: 'sky-high-admin',
      activePrincipal: admin,
      cases: SYNTHETIC_INTAKE_CASES,
      auditLog: [],
      suiteSummary: '',
    });
    assert.ok(skyHtml.includes('Sky-High Control-Plane Inventory'));

    const isolatedHtml = renderAbacSimulatorSection({
      viewMode: 'isolated-role',
      activePrincipal: ABAC_PRINCIPALS[1] ?? admin,
      activeMountId: 'hospital-north',
      cases: SYNTHETIC_INTAKE_CASES,
      auditLog: [],
      suiteSummary: '',
    });
    assert.ok(isolatedHtml.includes('Partition-Blocked in SAME Shared Table'));
  });
});
