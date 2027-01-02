import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AntiMetricsValidationError } from '../antiMetricsConfig.ts';
import { evaluateAntiMetricsGuardrails } from '../antiMetricsEvaluator.ts';
import { formatAntiMetricsReportMarkdown } from '../antiMetricsFormatter.ts';
import { ANTI_METRICS_VIOLATION_CODE, isAntiMetricsViolationCode } from '../antiMetricsRegistries.ts';
import { ANTI_METRICS_SCHEMA_VERSION } from '../antiMetricsScopeRegistries.ts';
import {
  EVALUATION_TRACK,
  METRIC_SIGNAL_KIND,
  isEvaluationTrack,
  isMetricSignalKind,
} from '../antiMetricsSignalRegistries.ts';

describe('antiMetricsEvaluator', () => {
  it('passes when legacy debt is scoped to changed-lines, signals are multi-dimensional, and 2 periods qualify', () => {
    const report = evaluateAntiMetricsGuardrails({
      schemaVersion: ANTI_METRICS_SCHEMA_VERSION,
      scope: 'platform-eng',
      legacyAssessments: [
        {
          filePath: 'src/legacy.ts',
          scope: 'changed-lines',
          penaltyApplied: 1,
          isLegacyFile: true,
        },
        {
          filePath: 'src/new.ts',
          scope: 'whole-file',
          penaltyApplied: 2,
          isLegacyFile: false,
        },
      ],
      collaborationSignals: [
        { contributorId: 'eng-1', departureOrSupportEvents: 3, punitivePenaltyApplied: 0 },
      ],
      levelCandidates: [
        {
          subjectId: 'eng-1',
          targetLevel: 'L5',
          consecutiveQualifyingPeriods: 2,
          signalsUsed: [METRIC_SIGNAL_KIND.DESIGN_IMPACT, METRIC_SIGNAL_KIND.RELIABILITY_OUTCOME],
          includesRawCoachingAnchors: false,
          evaluationTrack: EVALUATION_TRACK.CALIBRATED_OFFICIAL,
        },
        {
          subjectId: 'eng-2',
          targetLevel: 'L4',
          consecutiveQualifyingPeriods: 1,
          signalsUsed: [METRIC_SIGNAL_KIND.COMMIT_COUNT],
          includesRawCoachingAnchors: true,
          evaluationTrack: EVALUATION_TRACK.COACHING_RAW,
        },
      ],
    });

    assert.equal(report.ok, true);
    assert.equal(report.enabled, true);
    assert.equal(report.violations.length, 0);
    assert.match(formatAntiMetricsReportMarkdown(report), /PASS/);
  });

  it('flags whole-file legacy penalties, commit-count-only ranking, punitive collaboration, <2 periods, and coaching contamination', () => {
    const report = evaluateAntiMetricsGuardrails({
      scope: 'q4-calibration',
      legacyAssessments: [
        {
          filePath: 'src/old.ts',
          scope: 'whole-file',
          penaltyApplied: 5,
          isLegacyFile: true,
        },
      ],
      collaborationSignals: [
        { contributorId: 'eng-9', departureOrSupportEvents: 2, punitivePenaltyApplied: 3 },
      ],
      levelCandidates: [
        {
          subjectId: 'eng-9',
          targetLevel: 'L6',
          consecutiveQualifyingPeriods: 1,
          signalsUsed: [METRIC_SIGNAL_KIND.COMMIT_COUNT],
          includesRawCoachingAnchors: true,
          evaluationTrack: EVALUATION_TRACK.CALIBRATED_OFFICIAL,
        },
      ],
    });

    assert.equal(report.ok, false);
    const codes = report.violations.map((v) => v.code);
    assert.deepEqual(codes, [
      ANTI_METRICS_VIOLATION_CODE.COACHING_CONTAMINATION,
      ANTI_METRICS_VIOLATION_CODE.INSUFFICIENT_PERIODS,
      ANTI_METRICS_VIOLATION_CODE.PUNITIVE_COLLABORATION_SCORE,
      ANTI_METRICS_VIOLATION_CODE.SINGLE_METRIC_RANKING,
      ANTI_METRICS_VIOLATION_CODE.WHOLE_FILE_LEGACY_PENALTY,
    ]);
    assert.match(formatAntiMetricsReportMarkdown(report), /FAIL/);
  });

  it('respects opt-out disabled flag and rejects invalid scope or minPeriods', () => {
    const disabled = evaluateAntiMetricsGuardrails({
      scope: 'opt-out',
      config: { enabled: false },
      collaborationSignals: [{
        contributorId: 'eng-1',
        departureOrSupportEvents: 1,
        punitivePenaltyApplied: 10,
      }],
    });
    assert.equal(disabled.ok, true);
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.violations.length, 0);

    assert.throws(
      () => evaluateAntiMetricsGuardrails({ scope: '   ' }),
      AntiMetricsValidationError,
    );
    assert.throws(
      () => evaluateAntiMetricsGuardrails({ scope: 's', config: { minConsecutivePeriodsForLevelDecision: 0 } }),
      AntiMetricsValidationError,
    );
  });

  it('validates frozen enum type guards', () => {
    assert.equal(isAntiMetricsViolationCode('INSUFFICIENT_PERIODS'), true);
    assert.equal(isAntiMetricsViolationCode('UNKNOWN'), false);
    assert.equal(isMetricSignalKind('design-impact'), true);
    assert.equal(isMetricSignalKind('bad'), false);
    assert.equal(isEvaluationTrack('calibrated-official'), true);
    assert.equal(isEvaluationTrack('raw'), false);
  });
});
