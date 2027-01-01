import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AntiMetricsValidationError,
  DEFAULT_ANTI_METRICS_CONFIG,
  resolveAntiMetricsConfig,
} from '../antiMetricsConfig.ts';

describe('antiMetricsConfig', () => {
  it('merges partial overrides with defaults and validates minConsecutivePeriodsForLevelDecision', () => {
    assert.equal(Object.isFrozen(DEFAULT_ANTI_METRICS_CONFIG), true);
    const resolved = resolveAntiMetricsConfig({ minConsecutivePeriodsForLevelDecision: 3 });
    assert.equal(resolved.minConsecutivePeriodsForLevelDecision, 3);
    assert.equal(resolved.forbidWholeFileLegacyPenalty, true);

    assert.throws(
      () => resolveAntiMetricsConfig({ minConsecutivePeriodsForLevelDecision: 0 }),
      AntiMetricsValidationError,
    );
    assert.throws(
      () => resolveAntiMetricsConfig({ minConsecutivePeriodsForLevelDecision: 1.5 }),
      AntiMetricsValidationError,
    );
  });
});
