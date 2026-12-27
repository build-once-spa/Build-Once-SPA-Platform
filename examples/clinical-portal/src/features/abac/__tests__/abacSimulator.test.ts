import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ABAC_PRINCIPALS } from '../abacPrincipals.ts';
import { evaluateAbacAccess, runFullBoundaryVerificationSuite } from '../abacSimulator.ts';
import { SYNTHETIC_INTAKE_CASES } from '#portal/shared/data/portalData';

describe('examples/clinical-portal abacSimulator', () => {
  it('enforces row-prefix LeadingKeys ABAC and RBAC boundaries across 7 probes', () => {
    const northCoord = ABAC_PRINCIPALS.find((p) => p.id === 'north-coord');
    const westCase = SYNTHETIC_INTAKE_CASES.find((c) => c.institutionId === 'clinic-west');
    const northCase = SYNTHETIC_INTAKE_CASES.find((c) => c.institutionId === 'hospital-north');
    assert.ok(northCoord && westCase && northCase);

    const crossRead = evaluateAbacAccess(northCoord, westCase, 'GetItem');
    assert.equal(crossRead.allowed, false);
    assert.equal(crossRead.httpStatus, 403);
    assert.equal(crossRead.code, 'IAM_LEADING_KEYS_DENY');

    const ownApprove = evaluateAbacAccess(northCoord, northCase, 'UpdateStatus');
    assert.equal(ownApprove.allowed, false);
    assert.equal(ownApprove.code, 'RBAC_ROLE_DENY');

    const suite = runFullBoundaryVerificationSuite(SYNTHETIC_INTAKE_CASES);
    assert.equal(suite.totalProbes, 7);
    assert.equal(suite.passedAssertions, 7);
  });
});
