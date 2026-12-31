/** Single time-boxed governance waiver entry stored in `.build-once/waivers.json`. */
export interface WaiverEntry {
  readonly ruleId: string;
  readonly scope: string;
  readonly owner: string;
  readonly reason: string;
  readonly issueUrl: string;
  readonly expiresAt: string;
  readonly createdAt?: string;
}

/** Machine-readable validation error code for a waiver registry entry. */
export type WaiverValidationErrorCode =
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'MISSING_FIELD'
  | 'INVALID_OWNER'
  | 'INVALID_ISSUE_URL'
  | 'INVALID_EXPIRES_AT'
  | 'EXCEEDS_MAX_DAYS'
  | 'EXPIRED';

/** Structured validation or expiry failure for a waiver registry entry. */
export interface WaiverValidationError {
  readonly index: number;
  readonly ruleId?: string;
  readonly code: WaiverValidationErrorCode;
  readonly message: string;
}

/** Audit telemetry summary for active and expired waivers. */
export interface WaiverTelemetry {
  readonly activeCount: number;
  readonly expiredCount: number;
  readonly errorCount: number;
  readonly nearestExpiry?: string;
  readonly owners: readonly string[];
  readonly suppressedCount?: number;
}

/** Complete result of loading and validating `.build-once/waivers.json`. */
export interface WaiverRegistryResult {
  readonly ok: boolean;
  readonly exists: boolean;
  readonly waiversPath: string;
  readonly activeWaivers: readonly WaiverEntry[];
  readonly expiredWaivers: readonly WaiverEntry[];
  readonly errors: readonly WaiverValidationError[];
  readonly telemetry: WaiverTelemetry;
}

/** Options controlling waiver registry loading and time-box validation. */
export interface WaiverLoadOptions {
  readonly rootDir: string;
  readonly waiversPath?: string;
  readonly maxDays?: number;
  readonly now?: Date;
}
