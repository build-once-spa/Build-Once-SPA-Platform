import crypto from 'node:crypto';
import { CANONICAL_TASK_CLASSES, isAgenticTaskClass } from '../profiles/constants.ts';
import { TELEMETRY_VALIDATION_ERROR_REGISTRY } from './telemetryErrorRegistry.ts';
import type {
  SessionTelemetryInput,
  SessionTelemetryRecord,
  TelemetryCostClass,
  TelemetryGateStatus,
  TelemetryTokenEvidence,
} from './types.ts';

const MAX_IDENTIFIER_LEN = 120;
const VALID_GATE_STATUSES: readonly TelemetryGateStatus[] = ['pass', 'fail', 'skip'];
const VALID_TOKEN_EVIDENCE: readonly TelemetryTokenEvidence[] = ['measured', 'estimated'];
const SECRET_OR_PII_RE =
  /(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|sk-[A-Za-z0-9_-]{16,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,}|Bearer\s+\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/;

const COST_CLASS_MAP: Readonly<Record<string, TelemetryCostClass>> = {
  C0: 'C0',
  C0_LOCAL_FREE: 'C0',
  C1: 'C1',
  C1_HOSTED_FREE: 'C1',
  C2: 'C2',
  C2_SUBSCRIPTION_INCLUDED: 'C2',
  C3: 'C3',
  C3_PAYG_METERED: 'C3',
};

/** Machine-readable validation error code emitted when a telemetry record violates `RFC-007 §4`. */
export type TelemetryValidationErrorCode =
  | 'SECRET_OR_PII_DETECTED'
  | 'RAW_PROMPT_OR_SNIPPET_DETECTED'
  | 'INVALID_TELEMETRY_FIELD';

/** Typed error thrown when a telemetry record fails schema or `RFC-007 §4.2` zero-secret checks. */
export class TelemetryValidationError extends Error {
  readonly code: TelemetryValidationErrorCode;

  constructor(code: TelemetryValidationErrorCode, message?: string) {
    super(message ?? TELEMETRY_VALIDATION_ERROR_REGISTRY[code].message);
    this.name = 'TelemetryValidationError';
    this.code = code;
  }
}

/** Normalizes short (`C0`–`C3`) or full router `CostClass` strings to canonical `TelemetryCostClass`. */
export const normalizeTelemetryCostClass = (value: string): TelemetryCostClass | null => {
  return COST_CLASS_MAP[value.trim()] ?? null;
};

/** Rejects raw prompts, multi-line snippets, secrets, tokens, and email PII (`RFC-007 §4.2`). */
export const assertSafeTelemetryString = (field: string, value: string): string => {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new TelemetryValidationError('INVALID_TELEMETRY_FIELD', `Field "${field}" must be a non-empty string.`);
  }

  if (SECRET_OR_PII_RE.test(trimmed)) {
    throw new TelemetryValidationError('SECRET_OR_PII_DETECTED', `Field "${field}" contains a secret token or PII and was blocked by RFC-007 §4.2.`);
  }

  if (/[\r\n]/.test(trimmed) || trimmed.length > MAX_IDENTIFIER_LEN) {
    throw new TelemetryValidationError('RAW_PROMPT_OR_SNIPPET_DETECTED', `Field "${field}" exceeds ${MAX_IDENTIFIER_LEN} chars or contains newlines (raw prompts/snippets are forbidden).`);
  }

  return trimmed;
};

const assertNonNegativeNumber = (field: string, value: number): number => {
  if (!Number.isFinite(value) || value < 0) {
    throw new TelemetryValidationError('INVALID_TELEMETRY_FIELD', `Field "${field}" must be a non-negative finite number.`);
  }

  return value;
};

const normalizeGateOutcomes = (
  raw: Readonly<Record<string, TelemetryGateStatus>>,
): Readonly<Record<string, TelemetryGateStatus>> => {
  const out: Record<string, TelemetryGateStatus> = {};
  for (const [key, status] of Object.entries(raw)) {
    const safeKey = assertSafeTelemetryString(`gateOutcomes.${key}`, key);
    if (!VALID_GATE_STATUSES.includes(status)) {
      throw new TelemetryValidationError('INVALID_TELEMETRY_FIELD', `Invalid gate status "${String(status)}" for "${safeKey}".`);
    }

    out[safeKey] = status;
  }

  return out;
};

/** Validates, sanitizes, and normalizes an agent session telemetry input into an `RFC-007 §4` record. */
export const buildSessionTelemetryRecord = (
  input: SessionTelemetryInput,
  options: { readonly now?: () => Date; readonly idFactory?: () => string } = {},
): SessionTelemetryRecord => {
  if (!isAgenticTaskClass(input.taskClass)) {
    throw new TelemetryValidationError('INVALID_TELEMETRY_FIELD', `Invalid taskClass "${String(input.taskClass)}". Expected: ${CANONICAL_TASK_CLASSES.join(', ')}.`);
  }

  const costClass = normalizeTelemetryCostClass(input.costClass);
  if (!costClass) {
    throw new TelemetryValidationError('INVALID_TELEMETRY_FIELD', `Invalid costClass "${String(input.costClass)}". Expected C0..C3.`);
  }

  const sessionId = assertSafeTelemetryString('sessionId', input.sessionId ?? (options.idFactory?.() ?? crypto.randomUUID()));
  const parentSessionId = input.parentSessionId !== undefined
    ? assertSafeTelemetryString('parentSessionId', input.parentSessionId)
    : undefined;

  const timestamp = assertSafeTelemetryString('timestamp', input.timestamp ?? (options.now?.() ?? new Date()).toISOString());
  const repo = assertSafeTelemetryString('repo', input.repo);
  const toolId = assertSafeTelemetryString('toolId', input.toolId);

  const modelId = assertSafeTelemetryString('modelId', input.modelId);
  const toolsUsed = Array.from(new Set((input.toolsUsed ?? []).map((t, idx) => assertSafeTelemetryString(`toolsUsed[${idx}]`, t))));

  const hasTokens = input.estimatedInputTokens !== undefined || input.estimatedOutputTokens !== undefined;
  const tokenEvidence = input.tokenEvidence ?? (hasTokens ? 'estimated' : undefined);
  if (tokenEvidence !== undefined && !VALID_TOKEN_EVIDENCE.includes(tokenEvidence)) {
    throw new TelemetryValidationError('INVALID_TELEMETRY_FIELD', `Invalid tokenEvidence "${String(tokenEvidence)}".`);
  }

  const estimatedUsd = input.estimatedUsd !== undefined
    ? assertNonNegativeNumber('estimatedUsd', input.estimatedUsd)
    : (costClass === 'C0' || costClass === 'C1' ? 0 : undefined);

  return {
    sessionId,
    ...(parentSessionId === undefined ? {} : { parentSessionId }),
    timestamp,
    repo,
    taskClass: input.taskClass,
    toolId,
    modelId,
    costClass,
    toolsUsed,
    filesTouchedCount: assertNonNegativeNumber('filesTouchedCount', input.filesTouchedCount),
    commandsRunCount: assertNonNegativeNumber('commandsRunCount', input.commandsRunCount),
    gateOutcomes: normalizeGateOutcomes(input.gateOutcomes),
    handbackCount: assertNonNegativeNumber('handbackCount', input.handbackCount),
    ...(tokenEvidence === undefined ? {} : { tokenEvidence }),
    ...(input.estimatedInputTokens === undefined ? {} : { estimatedInputTokens: assertNonNegativeNumber('estimatedInputTokens', input.estimatedInputTokens) }),
    ...(input.estimatedOutputTokens === undefined ? {} : { estimatedOutputTokens: assertNonNegativeNumber('estimatedOutputTokens', input.estimatedOutputTokens) }),
    ...(estimatedUsd === undefined ? {} : { estimatedUsd }),
    ...(input.durationMs === undefined ? {} : { durationMs: assertNonNegativeNumber('durationMs', input.durationMs) }),
  };
};
