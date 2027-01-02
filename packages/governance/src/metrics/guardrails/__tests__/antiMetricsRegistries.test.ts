import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ANTI_METRICS_VIOLATION_CODE, isAntiMetricsViolationCode } from '../antiMetricsRegistries.ts';
import { LEGACY_ASSESSMENT_SCOPE, isLegacyAssessmentScope } from '../antiMetricsScopeRegistries.ts';
import {
  EVALUATION_TRACK,
  METRIC_SIGNAL_KIND,
  isEvaluationTrack,
  isMetricSignalKind,
} from '../antiMetricsSignalRegistries.ts';

describe('antiMetricsRegistries', () => {
  it('freezes all enum registries and validates values with runtime guards', () => {
    assert.equal(Object.isFrozen(ANTI_METRICS_VIOLATION_CODE), true);
    assert.equal(Object.isFrozen(METRIC_SIGNAL_KIND), true);
    assert.equal(Object.isFrozen(EVALUATION_TRACK), true);
    assert.equal(Object.isFrozen(LEGACY_ASSESSMENT_SCOPE), true);

    assert.equal(isAntiMetricsViolationCode(ANTI_METRICS_VIOLATION_CODE.INSUFFICIENT_PERIODS), true);
    assert.equal(isAntiMetricsViolationCode('UNKNOWN'), false);
    assert.equal(isMetricSignalKind(METRIC_SIGNAL_KIND.DESIGN_IMPACT), true);
    assert.equal(isMetricSignalKind('unknown'), false);
    assert.equal(isEvaluationTrack(EVALUATION_TRACK.CALIBRATED_OFFICIAL), true);
    assert.equal(isEvaluationTrack('unknown'), false);
    assert.equal(isLegacyAssessmentScope(LEGACY_ASSESSMENT_SCOPE.CHANGED_LINES), true);
    assert.equal(isLegacyAssessmentScope('unknown'), false);
  });
});
