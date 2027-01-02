import { redactText } from '../skills/miner/minerRedactor.ts';
import {
  isPlainObject,
  isReportStatus,
  readRedactedStringArray,
  validateReportProvenance,
} from './delegation/reportValidationHelpers.ts';
import type {
  DelegationEnvelope,
  DelegationReportValidationResult,
} from './types/delegation.ts';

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
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      code: 'INVALID_CHILD_REPORT',
      error: 'Child report must be a JSON object.',
    };
  }

  const status = raw['status'];
  if (!isReportStatus(status)) {
    return {
      ok: false,
      code: 'INVALID_CHILD_REPORT',
      error: 'Child report "status" must be pass, fail, or blocked.',
    };
  }

  const rawSummary = raw['summary'];
  if (typeof rawSummary !== 'string' || rawSummary.trim().length === 0) {
    return {
      ok: false,
      code: 'INVALID_CHILD_REPORT',
      error: 'Child report requires a non-empty "summary".',
    };
  }

  const evidence = readRedactedStringArray(raw['evidence']);
  const filesTouched = readRedactedStringArray(raw['filesTouched']);
  const followUps = readRedactedStringArray(raw['followUps']);
  if (!evidence || !filesTouched || !followUps) {
    return {
      ok: false,
      code: 'INVALID_CHILD_REPORT',
      error: 'Child report "evidence", "filesTouched", and "followUps" must be string arrays.',
    };
  }

  const zone1Requested = raw['zone1Requested'];
  if (typeof zone1Requested !== 'boolean') {
    return {
      ok: false,
      code: 'INVALID_CHILD_REPORT',
      error: 'Child report "zone1Requested" must be a boolean.',
    };
  }
  if (zone1Requested) {
    return {
      ok: false,
      code: 'ZONE_1_REQUEST_FORBIDDEN',
      error: 'Child subagent requested Zone 1 action, which is forbidden by delegation policy.',
    };
  }

  const provResult = validateReportProvenance(raw['provenance'], envelope);
  if (!provResult.ok) return provResult;

  return {
    ok: true,
    report: {
      status,
      summary: redactText(rawSummary).text.trim(),
      evidence,
      filesTouched,
      zone1Requested: false,
      followUps,
      provenance: provResult.provenance,
    },
  };
};
