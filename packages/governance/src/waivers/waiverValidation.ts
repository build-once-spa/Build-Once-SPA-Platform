import type { WaiverEntry, WaiverValidationError } from './types.ts';

/** Default maximum allowed waiver lifetime in days. */
export const DEFAULT_WAIVER_MAX_DAYS = 90;

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;
const HTTP_URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const ISSUE_ID_RE = /^(?:#\d+|[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+#\d+|[A-Z][A-Z0-9]+-\d+)$/;
const PLACEHOLDER_RE = /^(?:tbd|todo|none|n\/a|unknown|placeholder)$/i;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readNonEmptyString = (record: Record<string, unknown>, key: string): string => {
  const val = record[key];
  return typeof val === 'string' ? val.trim() : '';
};

/** Parses an ISO-8601 date or timestamp into epoch milliseconds. */
export const parseIsoMs = (raw: string): number | undefined => {
  if (!ISO_DATE_RE.test(raw)) return undefined;
  const normalized = raw.length === 10 ? `${raw}T23:59:59.999Z` : raw;
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : undefined;
};

/** Validates a single raw waiver registry entry against schema, owner, issue, ceiling, and expiry rules. */
export const validateWaiverEntry = (
  raw: unknown,
  index: number,
  nowMs: number,
  maxDays: number,
): { readonly waiver?: WaiverEntry; readonly errors: readonly WaiverValidationError[]; readonly expired: boolean } => {
  if (!isRecord(raw)) {
    return { errors: [{ index, code: 'INVALID_SCHEMA', message: `Waiver[${index}] must be a JSON object.` }], expired: false };
  }

  const ruleId = readNonEmptyString(raw, 'ruleId');
  const scope = readNonEmptyString(raw, 'scope');
  const owner = readNonEmptyString(raw, 'owner');

  const reason = readNonEmptyString(raw, 'reason');
  const issueUrl = readNonEmptyString(raw, 'issueUrl');
  const expiresAt = readNonEmptyString(raw, 'expiresAt');
  const createdAt = readNonEmptyString(raw, 'createdAt');

  const errors: WaiverValidationError[] = [];
  const label = ruleId || `#${index}`;

  for (const [field, val] of [['ruleId', ruleId], ['scope', scope], ['owner', owner], ['reason', reason], ['issueUrl', issueUrl], ['expiresAt', expiresAt]] as const) {
    if (!val) errors.push({ index, ...(ruleId ? { ruleId } : {}), code: 'MISSING_FIELD', message: `Waiver[${index}] (${label}) missing required "${field}".` });
  }
  if (owner && PLACEHOLDER_RE.test(owner)) {
    errors.push({ index, ...(ruleId ? { ruleId } : {}), code: 'INVALID_OWNER', message: `Waiver[${index}] (${label}) owner "${owner}" cannot be a placeholder.` });
  }
  if (issueUrl && !HTTP_URL_RE.test(issueUrl) && !ISSUE_ID_RE.test(issueUrl)) {
    errors.push({ index, ...(ruleId ? { ruleId } : {}), code: 'INVALID_ISSUE_URL', message: `Waiver[${index}] (${label}) issueUrl "${issueUrl}" must be a valid URL or issue ID.` });
  }

  const expiresMs = expiresAt ? parseIsoMs(expiresAt) : undefined;
  if (expiresAt && expiresMs === undefined) {
    errors.push({ index, ...(ruleId ? { ruleId } : {}), code: 'INVALID_EXPIRES_AT', message: `Waiver[${index}] (${label}) expiresAt "${expiresAt}" must be a valid ISO-8601 date.` });
  }
  const createdMs = createdAt ? parseIsoMs(createdAt) : undefined;
  if (createdAt && createdMs === undefined) {
    errors.push({ index, ...(ruleId ? { ruleId } : {}), code: 'INVALID_EXPIRES_AT', message: `Waiver[${index}] (${label}) createdAt "${createdAt}" must be a valid ISO-8601 date.` });
  }

  let expired = false;
  if (expiresMs !== undefined) {
    if (expiresMs - (createdMs ?? nowMs) > maxDays * MS_PER_DAY) {
      errors.push({ index, ...(ruleId ? { ruleId } : {}), code: 'EXCEEDS_MAX_DAYS', message: `Waiver[${index}] (${label}) expiresAt "${expiresAt}" exceeds ${maxDays}-day ceiling.` });
    }
    if (nowMs > expiresMs) {
      expired = true;
      errors.push({ index, ...(ruleId ? { ruleId } : {}), code: 'EXPIRED', message: `Waiver[${index}] (${label}) expired at ${expiresAt} (owner: ${owner || 'unknown'}, issue: ${issueUrl || 'none'}).` });
    }
  }

  const waiver: WaiverEntry | undefined = ruleId && scope && owner && reason && issueUrl && expiresAt
    ? { ruleId, scope, owner, reason, issueUrl, expiresAt, ...(createdAt ? { createdAt } : {}) }
    : undefined;
  return { ...(waiver === undefined ? {} : { waiver }), errors, expired };
};
