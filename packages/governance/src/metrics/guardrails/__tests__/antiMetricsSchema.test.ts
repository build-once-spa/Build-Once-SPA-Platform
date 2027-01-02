import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AntiMetricsValidationError } from '../antiMetricsConfig.ts';
import { ANTI_METRICS_SCHEMA_VERSION } from '../antiMetricsScopeRegistries.ts';
import { ANTI_METRICS_REPORT_JSON_SCHEMA, validateAntiMetricsInput } from '../antiMetricsSchema.ts';

describe('antiMetricsSchema', () => {
  it('validates a well-formed input payload and preserves optional sections', () => {
    const parsed = validateAntiMetricsInput({
      schemaVersion: ANTI_METRICS_SCHEMA_VERSION,
      scope: 'eng-metrics',
      config: { minConsecutivePeriodsForLevelDecision: 2 },
      legacyAssessments: [
        {
          filePath: 'src/a.ts',
          scope: 'changed-lines',
          penaltyApplied: 0,
          isLegacyFile: true,
        },
      ],
      collaborationSignals: [
        { contributorId: 'u1', departureOrSupportEvents: 1, punitivePenaltyApplied: 0 },
      ],
      levelCandidates: [
        {
          subjectId: 'u1',
          targetLevel: 'L5',
          consecutiveQualifyingPeriods: 2,
          signalsUsed: ['design-impact', 'review-throughput'],
          includesRawCoachingAnchors: false,
          evaluationTrack: 'calibrated-official',
        },
      ],
    });

    assert.equal(parsed.scope, 'eng-metrics');
    assert.equal(parsed.levelCandidates?.length, 1);
    assert.equal(ANTI_METRICS_REPORT_JSON_SCHEMA.properties.schemaVersion.const, '1.0');
  });

  it('rejects malformed payloads with AntiMetricsValidationError', () => {
    assert.throws(() => validateAntiMetricsInput(null), AntiMetricsValidationError);
    assert.throws(() => validateAntiMetricsInput({ scope: '' }), AntiMetricsValidationError);
    assert.throws(
      () => validateAntiMetricsInput({ scope: 'x', schemaVersion: '2.0' }),
      AntiMetricsValidationError,
    );
    assert.throws(
      () => validateAntiMetricsInput({
        scope: 'x',
        levelCandidates: [{
          subjectId: 'u1',
          targetLevel: 'L5',
          consecutiveQualifyingPeriods: 2,
          signalsUsed: ['not-a-signal'],
          includesRawCoachingAnchors: false,
          evaluationTrack: 'calibrated-official',
        }],
      }),
      AntiMetricsValidationError,
    );
  });
});
