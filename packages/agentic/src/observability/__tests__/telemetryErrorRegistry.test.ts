import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  TELEMETRY_COST_CLASS,
  TELEMETRY_GATE_STATUS,
  TELEMETRY_TOKEN_EVIDENCE,
  TELEMETRY_VALIDATION_ERROR_REGISTRY,
  isTelemetryGateStatus,
  isTelemetryTokenEvidence,
} from '../telemetryErrorRegistry.ts';

describe('telemetryErrorRegistry', () => {
  it('freezes telemetry enums and error registry', () => {
    assert.equal(Object.isFrozen(TELEMETRY_COST_CLASS), true);
    assert.equal(Object.isFrozen(TELEMETRY_GATE_STATUS), true);
    assert.equal(Object.isFrozen(TELEMETRY_TOKEN_EVIDENCE), true);
    assert.equal(Object.isFrozen(TELEMETRY_VALIDATION_ERROR_REGISTRY), true);
    assert.equal(isTelemetryGateStatus('pass'), true);
    assert.equal(isTelemetryGateStatus('unknown'), false);
    assert.equal(isTelemetryTokenEvidence('measured'), true);
    assert.equal(isTelemetryTokenEvidence('raw'), false);
  });
});
