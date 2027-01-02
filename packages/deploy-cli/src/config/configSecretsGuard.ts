import { SECRET_LEAK_REASON } from './secretLeakEnums.ts';
import type {
  SecretLeakFinding,
  ValidateEnvConfigOptions,
  ValidateEnvConfigResult,
} from './types.ts';

/** Schema version enforced on validated runtime environment config payloads and signed overlays. */
export const CONFIG_SCHEMA_VERSION = '1.0.0';

const SAFE_CONFIG_KEY_RE = /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/;

/** Regex matching restricted secret-bearing configuration key names. */
export const SECRET_KEY_RE =
  /(?:secret|token|password|passwd|pwd|private[_-]?key|api[_-]?key|access[_-]?key|auth[_-]?key|client[_-]?secret|signing[_-]?key|credential|bearer|cookie|session[_-]?key|connection[_-]?string|database[_-]?url|dsn)/i;

const SECRET_VALUE_PATTERNS: readonly RegExp[] = [
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/,
  /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/,
  /\bsk_(?:live|test)_[0-9A-Za-z]{16,}\b/,
  /(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp|https?):\/\/[^/\s:@]+:[^/\s@]+@/i,
];

const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/**
 * Inspects a single key/value pair for secret-like key names or credential-like values.
 * Never echoes raw secret values in returned diagnostic details.
 */
export const detectSecretLeak = (key: string, value: string): SecretLeakFinding | null => {
  if (SECRET_KEY_RE.test(key)) {
    return {
      key,
      reason: SECRET_LEAK_REASON.SECRET_KEY_NAME,
      detail: `Key "${key}" matches restricted secret naming policy.`,
    };
  }

  for (const pattern of SECRET_VALUE_PATTERNS) {
    if (pattern.test(value)) {
      return {
        key,
        reason: SECRET_LEAK_REASON.SECRET_VALUE_PATTERN,
        detail: `Value for "${key}" matches a restricted credential pattern ([REDACTED]).`,
      };
    }
  }

  return null;
};

/**
 * Validates an untrusted runtime environment config payload against schema version
 * `1.0.0`, flat primitive value invariants, allowlist rules, and secret-leak guards.
 */
export const validateEnvConfigPayload = (
  payload: unknown,
  options: ValidateEnvConfigOptions = {},
): ValidateEnvConfigResult => {
  const errors: string[] = [];
  const secretFindings: SecretLeakFinding[] = [];
  const values: Record<string, string> = {};

  if (!isPlainRecord(payload)) {
    return {
      valid: false,
      schemaVersion: CONFIG_SCHEMA_VERSION,
      environment: 'default',
      values,
      errors: ['Config payload must be a JSON object.'],
      secretFindings,
    };
  }

  const hasEnvelopeValues = Object.prototype.hasOwnProperty.call(payload, 'values');
  const rawSchema = payload['schemaVersion'];
  const rawEnv = payload['environment'];
  const environment = typeof rawEnv === 'string' && rawEnv.trim() ? rawEnv.trim() : 'default';

  if (options.requireSchemaVersion && rawSchema === undefined) {
    errors.push(`Missing required schemaVersion (expected "${CONFIG_SCHEMA_VERSION}").`);
  }
  if (rawSchema !== undefined && rawSchema !== CONFIG_SCHEMA_VERSION) {
    errors.push(`Unsupported schemaVersion "${String(rawSchema)}" (expected "${CONFIG_SCHEMA_VERSION}").`);
  }

  const entriesSource = hasEnvelopeValues ? payload['values'] : payload;
  if (!isPlainRecord(entriesSource)) {
    errors.push('Config "values" field must be a plain key/value object.');
    return {
      valid: false,
      schemaVersion: CONFIG_SCHEMA_VERSION,
      environment,
      values,
      errors,
      secretFindings,
    };
  }

  const allowedSet = options.allowedKeys ? new Set(options.allowedKeys) : null;

  for (const [key, rawVal] of Object.entries(entriesSource)) {
    if (!hasEnvelopeValues && (key === 'schemaVersion' || key === 'environment')) continue;
    if (!SAFE_CONFIG_KEY_RE.test(key)) {
      errors.push(`Invalid config key "${key}".`);
      continue;
    }

    if (allowedSet && !allowedSet.has(key)) {
      errors.push(`Config key "${key}" is not in the configured allowlist.`);
      continue;
    }

    if (typeof rawVal !== 'string' && typeof rawVal !== 'number' && typeof rawVal !== 'boolean') {
      errors.push(`Config value for "${key}" must be a string, number, or boolean.`);
      continue;
    }

    const stringVal = String(rawVal);
    const leak = detectSecretLeak(key, stringVal);
    if (leak) {
      secretFindings.push(leak);
      errors.push(leak.detail);
      continue;
    }
    values[key] = stringVal;
  }

  return {
    valid: errors.length === 0,
    schemaVersion: CONFIG_SCHEMA_VERSION,
    environment,
    values,
    errors,
    secretFindings,
  };
};
