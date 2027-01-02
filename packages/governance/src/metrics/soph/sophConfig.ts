import {
  SOPH_ATTRIBUTION_ERROR_CODE,
  SOPH_ATTRIBUTION_ERROR_REGISTRY,
  type SophAttributionErrorDescriptor,
} from './sophLanguageRegistries.ts';
import type { SophAttributionConfig, SophAttributionErrorCode } from './types.ts';

/** Typed validation error thrown on malformed sophistication attribution inputs or config. */
export class SophAttributionValidationError extends Error {
  readonly code: SophAttributionErrorCode;
  readonly descriptor: SophAttributionErrorDescriptor;

  constructor(
    message?: string,
    code: SophAttributionErrorCode = SOPH_ATTRIBUTION_ERROR_CODE.INVALID_INPUT,
  ) {
    const descriptor = SOPH_ATTRIBUTION_ERROR_REGISTRY[code];
    super(message && message.length > 0 ? message : descriptor.defaultMessage);
    this.name = 'SophAttributionValidationError';
    this.code = code;
    this.descriptor = descriptor;
  }
}

/** Default sophistication attribution policy configuration. */
export const DEFAULT_SOPH_ATTRIBUTION_CONFIG: SophAttributionConfig = Object.freeze({
  enabled: true,
  assistedPenaltyRate: 0.5,
  editorRewardRate: 0.25,
  requireFirstAuthorForModified: false,
  failOnNetRegression: false,
});

const validateRate = (value: number, field: string, max: number): void => {
  if (!Number.isFinite(value) || value < 0 || value > max) {
    throw new SophAttributionValidationError(
      `${field} must be a finite number in [0, ${max}].`,
      SOPH_ATTRIBUTION_ERROR_CODE.INVALID_CONFIG,
    );
  }
};

/** Merges and validates partial policy overrides against `DEFAULT_SOPH_ATTRIBUTION_CONFIG`. */
export const resolveSophAttributionConfig = (
  override?: Partial<SophAttributionConfig>,
): SophAttributionConfig => {
  const merged: SophAttributionConfig = Object.freeze({
    enabled: override?.enabled ?? DEFAULT_SOPH_ATTRIBUTION_CONFIG.enabled,
    assistedPenaltyRate:
      override?.assistedPenaltyRate ?? DEFAULT_SOPH_ATTRIBUTION_CONFIG.assistedPenaltyRate,
    editorRewardRate:
      override?.editorRewardRate ?? DEFAULT_SOPH_ATTRIBUTION_CONFIG.editorRewardRate,
    requireFirstAuthorForModified:
      override?.requireFirstAuthorForModified ??
      DEFAULT_SOPH_ATTRIBUTION_CONFIG.requireFirstAuthorForModified,
    failOnNetRegression:
      override?.failOnNetRegression ?? DEFAULT_SOPH_ATTRIBUTION_CONFIG.failOnNetRegression,
  });

  validateRate(merged.assistedPenaltyRate, 'assistedPenaltyRate', 1);
  validateRate(merged.editorRewardRate, 'editorRewardRate', 2);
  return merged;
};
