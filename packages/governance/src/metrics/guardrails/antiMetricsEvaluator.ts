import { AntiMetricsValidationError, resolveAntiMetricsConfig } from './antiMetricsConfig.ts';
import { ANTI_METRICS_VIOLATION_CODE } from './antiMetricsRegistries.ts';
import { ANTI_METRICS_SCHEMA_VERSION, LEGACY_ASSESSMENT_SCOPE } from './antiMetricsScopeRegistries.ts';
import { EVALUATION_TRACK, METRIC_SIGNAL_KIND } from './antiMetricsSignalRegistries.ts';
import type {
  AntiMetricsGuardrailConfig,
  AntiMetricsGuardrailInput,
  AntiMetricsGuardrailReport,
  AntiMetricsViolation,
  CollaborationSignalInput,
  LegacyDebtAssessmentInput,
  LevelDecisionCandidateInput,
} from './types.ts';

const checkLegacyAssessments = (
  assessments: readonly LegacyDebtAssessmentInput[],
  config: AntiMetricsGuardrailConfig,
): AntiMetricsViolation[] =>
  !config.forbidWholeFileLegacyPenalty
    ? []
    : assessments
        .filter((item) => item.isLegacyFile && item.scope === LEGACY_ASSESSMENT_SCOPE.WHOLE_FILE && item.penaltyApplied > 0)
        .map((item) => ({
          code: ANTI_METRICS_VIOLATION_CODE.WHOLE_FILE_LEGACY_PENALTY,
          subject: item.filePath,
          message: `Whole-file legacy penalty (${item.penaltyApplied}) applied to "${item.filePath}".`,
          remediation: 'Restrict quality penalties to changed-lines scope on legacy files.',
        }));

const checkCollaborationSignals = (
  signals: readonly CollaborationSignalInput[],
  config: AntiMetricsGuardrailConfig,
): AntiMetricsViolation[] =>
  !config.forbidPunitiveCollaborationScoring
    ? []
    : signals
        .filter((item) => item.punitivePenaltyApplied > 0)
        .map((item) => ({
          code: ANTI_METRICS_VIOLATION_CODE.PUNITIVE_COLLABORATION_SCORE,
          subject: item.contributorId,
          message: `Punitive collaboration/departure penalty (${item.punitivePenaltyApplied}) applied to "${item.contributorId}".`,
          remediation: 'Remove punitive scoring on collaboration, support, or departure events.',
        }));

const checkLevelCandidates = (
  candidates: readonly LevelDecisionCandidateInput[],
  config: AntiMetricsGuardrailConfig,
): AntiMetricsViolation[] => {
  const violations: AntiMetricsViolation[] = [];
  for (const candidate of candidates) {
    if (candidate.evaluationTrack !== EVALUATION_TRACK.CALIBRATED_OFFICIAL) continue;

    if (config.isolateCoachingFromCalibrated && candidate.includesRawCoachingAnchors) {
      violations.push({
        code: ANTI_METRICS_VIOLATION_CODE.COACHING_CONTAMINATION,
        subject: candidate.subjectId,
        message: `Calibrated level decision for "${candidate.subjectId}" (${candidate.targetLevel}) includes raw coaching anchors.`,
        remediation: 'Keep raw coaching anchors separate from official calibrated level evaluations.',
      });
    }

    if (candidate.consecutiveQualifyingPeriods < config.minConsecutivePeriodsForLevelDecision) {
      violations.push({
        code: ANTI_METRICS_VIOLATION_CODE.INSUFFICIENT_PERIODS,
        subject: candidate.subjectId,
        message: `Level decision for "${candidate.subjectId}" (${candidate.targetLevel}) has ${candidate.consecutiveQualifyingPeriods} qualifying period(s); requires ${config.minConsecutivePeriodsForLevelDecision}.`,
        remediation: `Require at least ${config.minConsecutivePeriodsForLevelDecision} consecutive qualifying periods before level decisions.`,
      });
    }

    const uniqueSignals = new Set(candidate.signalsUsed);
    const isCommitOnly =
      uniqueSignals.size === 1 && uniqueSignals.has(METRIC_SIGNAL_KIND.COMMIT_COUNT);
    if (config.requireMultiSignalForPromotion && (uniqueSignals.size <= 1 || isCommitOnly)) {
      violations.push({
        code: ANTI_METRICS_VIOLATION_CODE.SINGLE_METRIC_RANKING,
        subject: candidate.subjectId,
        message: `Level decision for "${candidate.subjectId}" (${candidate.targetLevel}) relies on a single metric or commit-count-only ranking.`,
        remediation: 'Combine at least two distinct engineering signals for calibrated level decisions.',
      });
    }
  }
  return violations;
};

const sortViolations = (violations: readonly AntiMetricsViolation[]): AntiMetricsViolation[] =>
  [...violations].sort(
    (a, b) =>
      a.code.localeCompare(b.code) ||
      a.subject.localeCompare(b.subject) ||
      a.message.localeCompare(b.message),
  );

/** Evaluates anti-metrics and fairness guardrails deterministically against legacy, collaboration, and level-decision inputs. */
export const evaluateAntiMetricsGuardrails = (
  input: AntiMetricsGuardrailInput,
): AntiMetricsGuardrailReport => {
  if (typeof input.scope !== 'string' || input.scope.trim().length === 0) {
    throw new AntiMetricsValidationError('Input scope must be a non-empty string.');
  }
  if (input.schemaVersion !== undefined && input.schemaVersion !== ANTI_METRICS_SCHEMA_VERSION) {
    throw new AntiMetricsValidationError(
      `Unsupported schemaVersion "${String(input.schemaVersion)}"; expected "${ANTI_METRICS_SCHEMA_VERSION}".`,
    );
  }

  const config = resolveAntiMetricsConfig(input.config);
  const legacyAssessments = input.legacyAssessments ?? [];
  const collaborationSignals = input.collaborationSignals ?? [];
  const levelCandidates = input.levelCandidates ?? [];

  const checkedCounts = {
    legacyAssessments: legacyAssessments.length,
    collaborationSignals: collaborationSignals.length,
    levelCandidates: levelCandidates.length,
  };

  if (!config.enabled) {
    return {
      schemaVersion: ANTI_METRICS_SCHEMA_VERSION,
      ok: true,
      enabled: false,
      scope: input.scope.trim(),
      config,
      checkedCounts,
      violations: [],
    };
  }

  const violations = sortViolations([
    ...checkLegacyAssessments(legacyAssessments, config),
    ...checkCollaborationSignals(collaborationSignals, config),
    ...checkLevelCandidates(levelCandidates, config),
  ]);

  return {
    schemaVersion: ANTI_METRICS_SCHEMA_VERSION,
    ok: violations.length === 0,
    enabled: true,
    scope: input.scope.trim(),
    config,
    checkedCounts,
    violations,
  };
};
