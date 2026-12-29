import { verifyContextEcho } from '../handoff/multiToolHandoff.ts';
import { redactText } from '../skills/miner/minerRedactor.ts';
import type {
  DelegationChildReport,
  DelegationEnvelope,
  DelegationReportValidationResult,
} from './types/delegation.ts';

const VALID_STATUSES = new Set(['pass', 'fail', 'blocked']);

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
};

const isReportStatus = (value: unknown): value is DelegationChildReport['status'] => {
  return typeof value === 'string' && VALID_STATUSES.has(value);
};

const readStringArray = (value: unknown): readonly string[] | null => {
  if (!Array.isArray(value)) return null;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    out.push(redactText(item).text.trim());
  }
  return out;
};

/** Parses JSON from child stdout (supports raw JSON or fenced ```json blocks). */
export const parseChildReportJson = (stdout: string): unknown => {
  const trimmed = stdout.trim();
  if (!trimmed) {
    throw new Error('Child subagent produced empty output.');
  }

  const fenceMatch = /```(?:json)?\s*\n([\s\S]*?)\n```/i.exec(trimmed);
  const candidate = fenceMatch?.[1]?.trim() ?? trimmed;
  return JSON.parse(candidate);
};

/** Validates a structured child report against the parent `DelegationEnvelope` (fail-closed). */
export const validateDelegationChildReport = (
  raw: unknown,
  envelope: DelegationEnvelope,
): DelegationReportValidationResult => {
  if (!isRecord(raw)) {
    return { ok: false, code: 'INVALID_CHILD_REPORT', error: 'Child report must be a JSON object.' };
  }

  const status = raw['status'];
  if (!isReportStatus(status)) {
    return { ok: false, code: 'INVALID_CHILD_REPORT', error: 'Child report "status" must be pass, fail, or blocked.' };
  }

  const rawSummary = raw['summary'];
  if (typeof rawSummary !== 'string' || rawSummary.trim().length === 0) {
    return { ok: false, code: 'INVALID_CHILD_REPORT', error: 'Child report requires a non-empty "summary".' };
  }

  const evidence = readStringArray(raw['evidence']);
  const filesTouched = readStringArray(raw['filesTouched']);
  const followUps = readStringArray(raw['followUps']);
  if (!evidence || !filesTouched || !followUps) {
    return { ok: false, code: 'INVALID_CHILD_REPORT', error: 'Child report "evidence", "filesTouched", and "followUps" must be string arrays.' };
  }

  const zone1Requested = raw['zone1Requested'];
  if (typeof zone1Requested !== 'boolean') {
    return { ok: false, code: 'INVALID_CHILD_REPORT', error: 'Child report "zone1Requested" must be a boolean.' };
  }

  if (zone1Requested) {
    return { ok: false, code: 'ZONE_1_REQUEST_FORBIDDEN', error: 'Child subagent requested Zone 1 action, which is forbidden by delegation policy.' };
  }

  const prov = raw['provenance'];
  if (!isRecord(prov)) {
    return { ok: false, code: 'INVALID_CHILD_REPORT', error: 'Child report requires a "provenance" object.' };
  }

  const subagentId = typeof prov['subagentId'] === 'string' ? prov['subagentId'].trim() : '';
  const harness = typeof prov['harness'] === 'string' ? prov['harness'].trim() : '';
  const modelId = typeof prov['modelId'] === 'string' ? redactText(prov['modelId']).text.trim() : '';
  const digest = typeof prov['contextEchoDigest'] === 'string' ? prov['contextEchoDigest'].trim() : '';

  if (!subagentId || subagentId !== envelope.subagentId) {
    return { ok: false, code: 'INVALID_CHILD_REPORT', error: `Provenance subagentId "${subagentId}" does not match "${envelope.subagentId}".` };
  }

  if (!harness || harness !== envelope.harness) {
    return { ok: false, code: 'INVALID_CHILD_REPORT', error: `Provenance harness "${harness}" does not match "${envelope.harness}".` };
  }

  if (!modelId) {
    return { ok: false, code: 'INVALID_CHILD_REPORT', error: 'Provenance requires a non-empty "modelId".' };
  }

  const echoCheck = verifyContextEcho(`CONTEXT_ECHO: ${digest}`, envelope.contextEchoDigest);
  if (!echoCheck.ok) {
    return { ok: false, code: 'CONTEXT_ECHO_MISMATCH', error: echoCheck.message };
  }

  const durationMs = typeof prov['durationMs'] === 'number' && Number.isFinite(prov['durationMs']) && prov['durationMs'] >= 0
    ? prov['durationMs']
    : undefined;

  const report: DelegationChildReport = {
    status,
    summary: redactText(rawSummary).text.trim(),
    evidence,
    filesTouched,
    zone1Requested: false,
    followUps,
    provenance: {
      subagentId: envelope.subagentId,
      harness: envelope.harness,
      modelId,
      taskClass: envelope.taskClass,
      contextEchoDigest: envelope.contextEchoDigest,
      ...(durationMs === undefined ? {} : { durationMs }),
    },
  };

  return { ok: true, report };
};
