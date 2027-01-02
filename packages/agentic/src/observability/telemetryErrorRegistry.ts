import type { TelemetryValidationErrorCode } from './telemetryValidator.ts';

/** Closed-world short cost-class identifiers stored in RFC-007 §4 session telemetry records. */
export const TELEMETRY_COST_CLASS = /*#__PURE__*/ Object.freeze({
  C0: 'C0',
  C1: 'C1',
  C2: 'C2',
  C3: 'C3',
} as const);

/** Canonical short cost-class identifier stored in RFC-007 §4 session telemetry records. */
export type TelemetryCostClass = (typeof TELEMETRY_COST_CLASS)[keyof typeof TELEMETRY_COST_CLASS];

/** Closed-world verification gate outcomes in a session ledger entry. */
export const TELEMETRY_GATE_STATUS = /*#__PURE__*/ Object.freeze({
  PASS: 'pass',
  FAIL: 'fail',
  SKIP: 'skip',
} as const);

/** Deterministic outcome recorded for each verification gate in a session ledger entry. */
export type TelemetryGateStatus = (typeof TELEMETRY_GATE_STATUS)[keyof typeof TELEMETRY_GATE_STATUS];

const TELEMETRY_GATE_STATUS_VALUES: ReadonlySet<string> = new Set(Object.values(TELEMETRY_GATE_STATUS));

/** Runtime type guard for `TelemetryGateStatus`. */
export const isTelemetryGateStatus = (value: unknown): value is TelemetryGateStatus =>
  typeof value === 'string' && TELEMETRY_GATE_STATUS_VALUES.has(value);

/** Closed-world provenance tags for token counts (`RFC-007 §4`). */
export const TELEMETRY_TOKEN_EVIDENCE = /*#__PURE__*/ Object.freeze({
  MEASURED: 'measured',
  ESTIMATED: 'estimated',
} as const);

/** Explicit provenance tag distinguishing measured from estimated token counts (`RFC-007 §4`). */
export type TelemetryTokenEvidence = (typeof TELEMETRY_TOKEN_EVIDENCE)[keyof typeof TELEMETRY_TOKEN_EVIDENCE];

const TELEMETRY_TOKEN_EVIDENCE_VALUES: ReadonlySet<string> = new Set(Object.values(TELEMETRY_TOKEN_EVIDENCE));

/** Runtime type guard for `TelemetryTokenEvidence`. */
export const isTelemetryTokenEvidence = (value: unknown): value is TelemetryTokenEvidence =>
  typeof value === 'string' && TELEMETRY_TOKEN_EVIDENCE_VALUES.has(value);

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
