import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ANTI_METRICS_SCHEMA_VERSION, LEGACY_ASSESSMENT_SCOPE, isLegacyAssessmentScope } from '../antiMetricsScopeRegistries.ts';
import {
  EVALUATION_TRACK,
  METRIC_SIGNAL_KIND,
  isEvaluationTrack,
  isMetricSignalKind,
} from '../antiMetricsSignalRegistries.ts';

describe('antiMetricsScopeAndSignalRegistries', () => {
  it('freezes scope, signal, and track registries with runtime guards', () => {
    assert.equal(ANTI_METRICS_SCHEMA_VERSION, '1.0');
    assert.equal(isLegacyAssessmentScope(LEGACY_ASSESSMENT_SCOPE.CHANGED_LINES), true);
    assert.equal(isLegacyAssessmentScope('bad'), false);
    assert.equal(isMetricSignalKind(METRIC_SIGNAL_KIND.DESIGN_IMPACT), true);
    assert.equal(isMetricSignalKind('bad'), false);
    assert.equal(isEvaluationTrack(EVALUATION_TRACK.CALIBRATED_OFFICIAL), true);
    assert.equal(isEvaluationTrack('bad'), false);
  });
});
