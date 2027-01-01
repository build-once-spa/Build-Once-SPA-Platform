import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ANTI_METRICS_SCHEMA_VERSION, LEGACY_ASSESSMENT_SCOPE, isLegacyAssessmentScope } from '../antiMetricsScopeRegistries.ts';

describe('antiMetricsScopeRegistries', () => {
  it('freezes LEGACY_ASSESSMENT_SCOPE and validates via isLegacyAssessmentScope', () => {
    assert.equal(Object.isFrozen(LEGACY_ASSESSMENT_SCOPE), true);
    assert.equal(ANTI_METRICS_SCHEMA_VERSION, '1.0');
    assert.equal(isLegacyAssessmentScope(LEGACY_ASSESSMENT_SCOPE.WHOLE_FILE), true);
    assert.equal(isLegacyAssessmentScope('invalid'), false);
  });
});
