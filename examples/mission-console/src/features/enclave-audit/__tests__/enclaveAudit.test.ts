import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ENCLAVE_PM_SCORECARD_COPY,
  evaluateEnclaveBoundaryProbe,
  runAllEnclaveBoundaryAudit,
} from '../enclaveAudit.ts';
import { ENCLAVE_PROFILES } from '#mission/shared/data/missionData';

describe('examples/mission-console enclaveAudit', () => {
  it('enforces edge 403 gate, airgap 0-egress, and runs 4-enclave audit', () => {
    assert.ok(ENCLAVE_PM_SCORECARD_COPY.headline.includes('4 of 4'));

    const gated = ENCLAVE_PROFILES.find((p) => p.previewGate);
    const scif = ENCLAVE_PROFILES.find((p) => p.id === 'airgap-scif');
    assert.ok(gated && scif);

    const denied = evaluateEnclaveBoundaryProbe(gated, 'unauthenticated-access', false);
    assert.equal(denied.allowed, false);
    assert.equal(denied.httpStatus, '403 Forbidden');

    const unlocked = evaluateEnclaveBoundaryProbe(gated, 'unauthenticated-access', true);
    assert.equal(unlocked.allowed, true);

    const egress = evaluateEnclaveBoundaryProbe(scif, 'external-cdn-egress', false);
    assert.equal(egress.verdictKind, 'airgap-protected');

    const audit = runAllEnclaveBoundaryAudit(false);
    assert.equal(audit.totalChecks, ENCLAVE_PROFILES.length);
    assert.equal(audit.enforcedChecks, ENCLAVE_PROFILES.length);
  });
});
