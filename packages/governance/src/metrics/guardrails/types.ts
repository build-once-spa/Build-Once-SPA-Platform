import type { ANTI_METRICS_VIOLATION_CODE } from './antiMetricsRegistries.ts';
import type { ANTI_METRICS_SCHEMA_VERSION, LEGACY_ASSESSMENT_SCOPE } from './antiMetricsScopeRegistries.ts';
import type { EVALUATION_TRACK, METRIC_SIGNAL_KIND } from './antiMetricsSignalRegistries.ts';

/** Supported schema version literal for anti-metrics guardrail contracts. */
export type AntiMetricsSchemaVersion = typeof ANTI_METRICS_SCHEMA_VERSION;

/** Violation code union for anti-metrics and fairness guardrails. */
export type AntiMetricsViolationCode =
  (typeof ANTI_METRICS_VIOLATION_CODE)[keyof typeof ANTI_METRICS_VIOLATION_CODE];

/** Metric signal kind union. */
export type MetricSignalKind = (typeof METRIC_SIGNAL_KIND)[keyof typeof METRIC_SIGNAL_KIND];

/** Evaluation track union. */
export type EvaluationTrack = (typeof EVALUATION_TRACK)[keyof typeof EVALUATION_TRACK];

/** Legacy assessment scope union. */
export type LegacyAssessmentScope =
  (typeof LEGACY_ASSESSMENT_SCOPE)[keyof typeof LEGACY_ASSESSMENT_SCOPE];

/** Policy configuration controlling anti-metrics and fairness guardrails. */
export interface AntiMetricsGuardrailConfig {
  readonly enabled: boolean;
  readonly minConsecutivePeriodsForLevelDecision: number;
  readonly requireMultiSignalForPromotion: boolean;
  readonly forbidWholeFileLegacyPenalty: boolean;
  readonly forbidPunitiveCollaborationScoring: boolean;
  readonly isolateCoachingFromCalibrated: boolean;
}

/** Legacy-file quality assessment entry checked against whole-file penalty bans. */
export interface LegacyDebtAssessmentInput {
  readonly filePath: string;
  readonly scope: LegacyAssessmentScope;
  readonly penaltyApplied: number;
  readonly isLegacyFile: boolean;
}

/** Collaboration or departure signal entry checked against punitive scoring bans. */
export interface CollaborationSignalInput {
  readonly contributorId: string;
  readonly departureOrSupportEvents: number;
  readonly punitivePenaltyApplied: number;
}

/** Level-decision candidate evaluated for multi-period, multi-signal, and coaching-isolation rules. */
export interface LevelDecisionCandidateInput {
  readonly subjectId: string;
  readonly targetLevel: string;
  readonly consecutiveQualifyingPeriods: number;
  readonly signalsUsed: readonly MetricSignalKind[];
  readonly includesRawCoachingAnchors: boolean;
  readonly evaluationTrack: EvaluationTrack;
}

/** Validated input contract for `evaluateAntiMetricsGuardrails`. */
export interface AntiMetricsGuardrailInput {
  readonly schemaVersion?: AntiMetricsSchemaVersion;
  readonly scope: string;
  readonly config?: Partial<AntiMetricsGuardrailConfig>;
  readonly legacyAssessments?: readonly LegacyDebtAssessmentInput[];
  readonly collaborationSignals?: readonly CollaborationSignalInput[];
  readonly levelCandidates?: readonly LevelDecisionCandidateInput[];
}

/** Individual guardrail violation emitted when a fairness or anti-metrics rule is breached. */
export interface AntiMetricsViolation {
  readonly code: AntiMetricsViolationCode;
  readonly subject: string;
  readonly message: string;
  readonly remediation: string;
}

/** Deterministic, schema-validated report returned by `evaluateAntiMetricsGuardrails`. */
export interface AntiMetricsGuardrailReport {
  readonly schemaVersion: AntiMetricsSchemaVersion;
  readonly ok: boolean;
  readonly enabled: boolean;
  readonly scope: string;
  readonly config: AntiMetricsGuardrailConfig;
  readonly checkedCounts: {
    readonly legacyAssessments: number;
    readonly collaborationSignals: number;
    readonly levelCandidates: number;
  };
  readonly violations: readonly AntiMetricsViolation[];
}
