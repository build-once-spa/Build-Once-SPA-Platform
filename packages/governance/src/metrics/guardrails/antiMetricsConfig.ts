import { ANTI_METRICS_VIOLATION_CODE } from './antiMetricsRegistries.ts';
import type { AntiMetricsGuardrailConfig } from './types.ts';

/** Typed validation error thrown on malformed anti-metrics guardrail inputs or config. */
export class AntiMetricsValidationError extends Error {
  readonly code = ANTI_METRICS_VIOLATION_CODE.INVALID_INPUT;

  constructor(message: string) {
    super(message);
    this.name = 'AntiMetricsValidationError';
  }
}

/** Default fairness and anti-metrics guardrail policy. */
export const DEFAULT_ANTI_METRICS_CONFIG: AntiMetricsGuardrailConfig = Object.freeze({
  enabled: true,
  minConsecutivePeriodsForLevelDecision: 2,
  requireMultiSignalForPromotion: true,
  forbidWholeFileLegacyPenalty: true,
  forbidPunitiveCollaborationScoring: true,
  isolateCoachingFromCalibrated: true,
});

/** Merges and validates partial policy overrides against `DEFAULT_ANTI_METRICS_CONFIG`. */
export const resolveAntiMetricsConfig = (
  override?: Partial<AntiMetricsGuardrailConfig>,
): AntiMetricsGuardrailConfig => {
  const merged: AntiMetricsGuardrailConfig = Object.freeze({
    enabled: override?.enabled ?? DEFAULT_ANTI_METRICS_CONFIG.enabled,
    minConsecutivePeriodsForLevelDecision:
      override?.minConsecutivePeriodsForLevelDecision ??
      DEFAULT_ANTI_METRICS_CONFIG.minConsecutivePeriodsForLevelDecision,
    requireMultiSignalForPromotion:
      override?.requireMultiSignalForPromotion ??
      DEFAULT_ANTI_METRICS_CONFIG.requireMultiSignalForPromotion,
    forbidWholeFileLegacyPenalty:
      override?.forbidWholeFileLegacyPenalty ??
      DEFAULT_ANTI_METRICS_CONFIG.forbidWholeFileLegacyPenalty,
    forbidPunitiveCollaborationScoring:
      override?.forbidPunitiveCollaborationScoring ??
      DEFAULT_ANTI_METRICS_CONFIG.forbidPunitiveCollaborationScoring,
    isolateCoachingFromCalibrated:
      override?.isolateCoachingFromCalibrated ??
      DEFAULT_ANTI_METRICS_CONFIG.isolateCoachingFromCalibrated,
  });

  if (
    !Number.isInteger(merged.minConsecutivePeriodsForLevelDecision) ||
    merged.minConsecutivePeriodsForLevelDecision < 1
  ) {
    throw new AntiMetricsValidationError(
      'minConsecutivePeriodsForLevelDecision must be a positive integer (>= 1).',
    );
  }

  return merged;
};
