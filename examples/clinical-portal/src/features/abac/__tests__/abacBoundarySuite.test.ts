import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runFullBoundaryVerificationSuite } from '../abacBoundarySuite.ts';
import { SYNTHETIC_INTAKE_CASES } from '#portal/shared/data/portalData';

describe('examples/clinical-portal abacBoundarySuite', () => {
  it('verifies all 7 cross-site and cross-role boundary probes', () => {
    const suite = runFullBoundaryVerificationSuite(SYNTHETIC_INTAKE_CASES);
    assert.equal(suite.totalProbes, 7);
    assert.equal(suite.passedAssertions, 7);
    assert.equal(suite.decisions.length, 7);
  });

  it('returns empty summary when given no cases', () => {
    const suite = runFullBoundaryVerificationSuite([]);
    assert.deepEqual(suite, { totalProbes: 0, passedAssertions: 0, decisions: [] });
  });
});
