import type { TelemetryValidationErrorCode } from './telemetryValidator.ts';

/** Descriptor metadata for a `TelemetryValidationErrorCode` entry. */
interface TelemetryValidationErrorDescriptor {
  readonly code: TelemetryValidationErrorCode;
  readonly message: string;
}

/** Exhaustive frozen descriptor registry for `TelemetryValidationErrorCode`. */
export const TELEMETRY_VALIDATION_ERROR_REGISTRY: Readonly<
  Record<TelemetryValidationErrorCode, TelemetryValidationErrorDescriptor>
> = Object.freeze({
  SECRET_OR_PII_DETECTED: Object.freeze({
    code: 'SECRET_OR_PII_DETECTED',
    message: 'Telemetry field contains a secret token or PII and was blocked by RFC-007 §4.2.',
  }),
  RAW_PROMPT_OR_SNIPPET_DETECTED: Object.freeze({
    code: 'RAW_PROMPT_OR_SNIPPET_DETECTED',
    message: 'Telemetry field contains a raw prompt or multi-line snippet blocked by RFC-007 §4.2.',
  }),
  INVALID_TELEMETRY_FIELD: Object.freeze({
    code: 'INVALID_TELEMETRY_FIELD',
    message: 'Telemetry field failed schema validation.',
  }),
});
