import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  INSTITUTION_MOUNTS,
  SYNTHETIC_INTAKE_CASES,
  computePortalCostEstimate,
  formatPrivateEdgeCost,
} from '../portalData.ts';

describe('examples/clinical-portal portalData', () => {
  it('computes coherent private cloud edge vs PaaS cost estimates and exports mounts/cases', () => {
    assert.ok(INSTITUTION_MOUNTS.length >= 3);
    assert.ok(SYNTHETIC_INTAKE_CASES.length >= 4);
    const est = computePortalCostEstimate(4, 10);
    assert.equal(est.awsAnnual, 24);
    assert.equal(est.awsMonthlyEquivalent, 2);
    assert.ok(est.netSavings > 0);
    assert.ok(formatPrivateEdgeCost(est).includes('$24/yr'));
    assert.ok(formatPrivateEdgeCost(est).includes('$2.00/mo'));
  });
});
