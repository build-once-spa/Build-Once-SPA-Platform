import type { WaiverValidationError, WaiverValidationErrorCode } from './types.ts';

/** Metadata descriptor coupled to each `WaiverValidationErrorCode`. */
export interface WaiverValidationErrorDescriptor {
  readonly code: WaiverValidationErrorCode;
  readonly title: string;
  readonly defaultMessage: string;
  readonly blocksMerge: boolean;
}

/** Exhaustive frozen descriptor registry for `WaiverValidationErrorCode`. */
export const WAIVER_VALIDATION_ERROR_REGISTRY: Readonly<
  Record<WaiverValidationErrorCode, WaiverValidationErrorDescriptor>
> = Object.freeze({
  INVALID_JSON: Object.freeze({
    code: 'INVALID_JSON',
    title: 'Invalid Waiver JSON',
    defaultMessage: 'Waiver registry file is not valid JSON.',
    blocksMerge: true,
  }),
  INVALID_SCHEMA: Object.freeze({
    code: 'INVALID_SCHEMA',
    title: 'Invalid Waiver Schema',
    defaultMessage: 'Waiver registry payload does not match the expected schema.',
    blocksMerge: true,
  }),
  MISSING_FIELD: Object.freeze({
    code: 'MISSING_FIELD',
    title: 'Missing Waiver Field',
    defaultMessage: 'Waiver entry is missing a required field.',
    blocksMerge: true,
  }),
  INVALID_OWNER: Object.freeze({
    code: 'INVALID_OWNER',
    title: 'Invalid Waiver Owner',
    defaultMessage: 'Waiver owner cannot be a placeholder value.',
    blocksMerge: true,
  }),
  INVALID_ISSUE_URL: Object.freeze({
    code: 'INVALID_ISSUE_URL',
    title: 'Invalid Issue Reference',
    defaultMessage: 'Waiver issueUrl must be a valid HTTP(S) URL or issue reference.',
    blocksMerge: true,
  }),
  INVALID_EXPIRES_AT: Object.freeze({
    code: 'INVALID_EXPIRES_AT',
    title: 'Invalid Waiver Timestamp',
    defaultMessage: 'Waiver date field must be a valid ISO-8601 date or timestamp.',
    blocksMerge: true,
  }),
  EXCEEDS_MAX_DAYS: Object.freeze({
    code: 'EXCEEDS_MAX_DAYS',
    title: 'Waiver Lifetime Exceeded',
    defaultMessage: 'Waiver expiresAt exceeds the maximum allowed lifetime.',
    blocksMerge: true,
  }),
  EXPIRED: Object.freeze({
    code: 'EXPIRED',
    title: 'Waiver Expired',
    defaultMessage: 'Time-boxed governance waiver has expired.',
    blocksMerge: true,
  }),
});

/** Builds a `WaiverValidationError` backed by `WAIVER_VALIDATION_ERROR_REGISTRY`. */
export const createWaiverValidationError = (
  index: number,
  code: WaiverValidationErrorCode,
  message?: string,
  ruleId?: string,
): WaiverValidationError => {
  const descriptor = WAIVER_VALIDATION_ERROR_REGISTRY[code];
  return {
    index,
    ...(ruleId ? { ruleId } : {}),
    code: descriptor.code,
    message: message ?? descriptor.defaultMessage,
  };
};
