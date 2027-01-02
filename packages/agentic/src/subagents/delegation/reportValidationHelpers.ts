import { verifyContextEcho } from '#agentic/handoff/multiToolHandoff';
import { redactText } from '#agentic/skills/miner/minerRedactor';
import type {
  DelegationChildReport,
  DelegationChildReportProvenance,
  DelegationEnvelope,
  DelegationReportValidationResult,
} from '../types/delegation.ts';

const VALID_STATUSES = new Set(['pass', 'fail', 'blocked']);

/** Type guard verifying a non-null non-array plain record. */
export const isPlainObject = (value: unknown): value is Readonly<Record<string, unknown>> => {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
};

/** Type guard verifying a valid child report status (`pass`, `fail`, or `blocked`). */
export const isReportStatus = (value: unknown): value is DelegationChildReport['status'] => {
  return typeof value === 'string' && VALID_STATUSES.has(value);
};

/** Reads and redacts a string array field, returning `null` if invalid. */
export const readRedactedStringArray = (value: unknown): readonly string[] | null => {
  if (!Array.isArray(value)) return null;

  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    out.push(redactText(item).text.trim());
  }
  return out;
};

/** Validates child report provenance and context-echo digest against the parent envelope. */
export const validateReportProvenance = (
  rawProv: unknown,
  envelope: DelegationEnvelope,
): { readonly ok: true; readonly provenance: DelegationChildReportProvenance } | { readonly ok: false; readonly code: NonNullable<DelegationReportValidationResult['code']>; readonly error: string } => {
  if (!isPlainObject(rawProv)) {
    return {
      ok: false,
      code: 'INVALID_CHILD_REPORT',
      error: 'Child report requires a "provenance" object.',
    };
  }

  const subagentId = typeof rawProv['subagentId'] === 'string' ? rawProv['subagentId'].trim() : '';
  const harness = typeof rawProv['harness'] === 'string' ? rawProv['harness'].trim() : '';
  const modelId = typeof rawProv['modelId'] === 'string' ? redactText(rawProv['modelId']).text.trim() : '';
  const digest = typeof rawProv['contextEchoDigest'] === 'string' ? rawProv['contextEchoDigest'].trim() : '';

  if (!subagentId || subagentId !== envelope.subagentId) {
    return {
      ok: false,
      code: 'INVALID_CHILD_REPORT',
      error: `Provenance subagentId "${subagentId}" does not match "${envelope.subagentId}".`,
    };
  }
  if (!harness || harness !== envelope.harness) {
    return {
      ok: false,
      code: 'INVALID_CHILD_REPORT',
      error: `Provenance harness "${harness}" does not match "${envelope.harness}".`,
    };
  }
  if (!modelId) {
    return {
      ok: false,
      code: 'INVALID_CHILD_REPORT',
      error: 'Provenance requires a non-empty "modelId".',
    };
  }

  const echoCheck = verifyContextEcho(`CONTEXT_ECHO: ${digest}`, envelope.contextEchoDigest);
  if (!echoCheck.ok) {
    return { ok: false, code: 'CONTEXT_ECHO_MISMATCH', error: echoCheck.message };
  }

  const durationMs = typeof rawProv['durationMs'] === 'number' && Number.isFinite(rawProv['durationMs']) && rawProv['durationMs'] >= 0
    ? rawProv['durationMs']
    : undefined;

  return {
    ok: true,
    provenance: {
      subagentId: envelope.subagentId,
      harness: envelope.harness,
      modelId,
      taskClass: envelope.taskClass,
      contextEchoDigest: envelope.contextEchoDigest,
      ...(durationMs === undefined ? {} : { durationMs }),
    },
  };
};
