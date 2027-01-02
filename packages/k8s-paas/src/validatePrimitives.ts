import type { WorkloadDiagnostic } from './types.ts';
import { WORKLOAD_ERROR_CODE } from './workloadErrorCode.ts';

const SECRET_KEY_RE = /(?:^|_|-)(secret|password|passwd|token|api[-_]?key|private[-_]?key|credential|auth)(?:$|_|-)/i;
const SECRET_VALUE_RE = /(?:AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
const DNS_LABEL_RE = /^[a-z][a-z0-9-]{0,62}$/;

/** Returns `true` when `value` is a non-null, non-array object. */
export const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Returns `true` when `value` is a non-empty string after trimming. */
export const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

/** Returns `true` when `value` is a valid lowercase DNS label (`^[a-z][a-z0-9-]{0,62}$`). */
export const isValidDnsLabel = (value: unknown): value is string => {
  return typeof value === 'string' && DNS_LABEL_RE.test(value);
};

/** Validates a string-to-string map, optionally rejecting secret-like keys or values. */
export const validateStringMap = (
  raw: unknown,
  path: string,
  errors: WorkloadDiagnostic[],
  checkSecrets: boolean,
): Readonly<Record<string, string>> | undefined => {
  if (raw === undefined) return undefined;

  if (!isPlainRecord(raw)) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path,
      message: `"${path}" must be a string map.`,
    });
    return undefined;
  }

  const out: Record<string, string> = {};

  for (const key of Object.keys(raw).sort()) {
    const val = raw[key];

    if (typeof val !== 'string') {
      errors.push({
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: `${path}.${key}`,
        message: `"${path}.${key}" must be a string.`,
      });
      continue;
    }

    if (checkSecrets && (SECRET_KEY_RE.test(key) || SECRET_VALUE_RE.test(val))) {
      errors.push({
        code: WORKLOAD_ERROR_CODE.SECRET_LEAK,
        path: `${path}.${key}`,
        message: `Potential secret detected in "${path}.${key}".`,
        remediation: 'Move sensitive values to WorkloadSpec.resources (StatefulResourceClaimPort) instead of variables.',
      });
      continue;
    }

    out[key] = val;
  }

  return out;
};
