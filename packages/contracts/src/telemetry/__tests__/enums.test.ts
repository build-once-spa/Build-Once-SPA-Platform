import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isTelemetrySeverity, TELEMETRY_SEVERITY } from '../enums.ts';

describe('@build-once-spa/contracts/telemetry enums', () => {
  it('freezes TELEMETRY_SEVERITY and validates values with isTelemetrySeverity', () => {
    assert.equal(Object.isFrozen(TELEMETRY_SEVERITY), true);
    assert.equal(isTelemetrySeverity(TELEMETRY_SEVERITY.FATAL), true);
    assert.equal(isTelemetrySeverity('unknown'), false);
  });
});
