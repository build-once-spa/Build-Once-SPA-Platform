import { createHmac, timingSafeEqual } from 'node:crypto';
import { CONFIG_SCHEMA_VERSION, detectSecretLeak } from './configSecretsGuard.ts';
import type {
  RuntimeConfigOverlayPayload,
  SignRuntimeConfigOverlayOptions,
  SignedRuntimeConfigOverlay,
  VerifyRuntimeConfigOverlayResult,
} from './types.ts';

const HEX_SHA256_RE = /^[a-f0-9]{64}$/;

const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const canonicalizeOverlayPayload = (payload: RuntimeConfigOverlayPayload): string => {
  const sortedValues: Record<string, string> = {};
  for (const key of Object.keys(payload.values).sort()) {
    const val = payload.values[key];
    if (val !== undefined) sortedValues[key] = val;
  }

  return JSON.stringify({
    schemaVersion: payload.schemaVersion,
    environment: payload.environment,
    issuedAt: payload.issuedAt,
    values: sortedValues,
  });
};

const assertCleanOverlayValues = (values: Readonly<Record<string, string>>): Record<string, string> => {
  const clean: Record<string, string> = {};

  for (const [key, value] of Object.entries(values)) {
    if (typeof value !== 'string') {
      throw new Error(`Runtime config overlay value for "${key}" must be a string.`);
    }
    const finding = detectSecretLeak(key, value);
    if (finding) {
      throw new Error(`Secret-leak blocked while signing overlay key "${key}": ${finding.detail}`);
    }
    clean[key] = value;
  }

  return clean;
};

/**
 * Signs a schema-versioned runtime configuration overlay using HMAC-SHA256 after
 * enforcing strict secret-leak guards on every key/value pair.
 */
export const signRuntimeConfigOverlay = (
  values: Readonly<Record<string, string>>,
  signingSecret: string,
  options: SignRuntimeConfigOverlayOptions = {},
): SignedRuntimeConfigOverlay => {
  if (typeof signingSecret !== 'string' || signingSecret.trim().length < 16) {
    throw new Error('signRuntimeConfigOverlay requires a signingSecret of at least 16 characters.');
  }

  const cleanValues = assertCleanOverlayValues(values);
  const environment = options.environment?.trim() || 'default';
  const issuedAt = options.issuedAt?.trim() || new Date().toISOString();
  const payload: RuntimeConfigOverlayPayload = {
    schemaVersion: CONFIG_SCHEMA_VERSION,
    environment,
    issuedAt,
    values: cleanValues,
  };

  const signature = createHmac('sha256', signingSecret)
    .update(canonicalizeOverlayPayload(payload), 'utf8')
    .digest('hex');

  return {
    ...payload,
    algorithm: 'hmac-sha256',
    ...(options.keyId?.trim() ? { keyId: options.keyId.trim() } : {}),
    signature,
  };
};

/**
 * Verifies a signed runtime configuration overlay's schema version, secret-leak
 * invariants, and constant-time HMAC-SHA256 signature.
 */
export const verifyRuntimeConfigOverlay = (
  candidate: unknown,
  signingSecret: string,
): VerifyRuntimeConfigOverlayResult => {
  if (typeof signingSecret !== 'string' || signingSecret.trim().length < 16) {
    return { valid: false, reason: 'Signing secret must be at least 16 characters.' };
  }
  if (!isPlainRecord(candidate)) {
    return { valid: false, reason: 'Overlay artifact must be a JSON object.' };
  }

  const schemaVersion = candidate['schemaVersion'];
  const environment = candidate['environment'];
  const issuedAt = candidate['issuedAt'];
  const algorithm = candidate['algorithm'];
  const signature = candidate['signature'];
  const rawValues = candidate['values'];

  if (schemaVersion !== CONFIG_SCHEMA_VERSION) {
    return { valid: false, reason: `Unsupported schemaVersion "${String(schemaVersion)}".` };
  }
  if (algorithm !== 'hmac-sha256') {
    return { valid: false, reason: `Unsupported signature algorithm "${String(algorithm)}".` };
  }

  if (typeof environment !== 'string' || !environment.trim() || typeof issuedAt !== 'string' || !issuedAt.trim()) {
    return { valid: false, reason: 'Overlay artifact requires non-empty environment and issuedAt strings.' };
  }
  if (typeof signature !== 'string' || !HEX_SHA256_RE.test(signature)) {
    return { valid: false, reason: 'Overlay signature must be a 64-character lowercase hex SHA-256 HMAC.' };
  }

  if (!isPlainRecord(rawValues)) {
    return { valid: false, reason: 'Overlay values must be a string-valued map.' };
  }

  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawValues)) {
    if (typeof v !== 'string') {
      return { valid: false, reason: `Overlay value for "${k}" must be a string.` };
    }
    if (detectSecretLeak(k, v)) {
      return { valid: false, reason: `Secret-leak detected in overlay key "${k}".` };
    }
    values[k] = v;
  }

  const payload: RuntimeConfigOverlayPayload = {
    schemaVersion,
    environment,
    issuedAt,
    values,
  };
  const expectedHex = createHmac('sha256', signingSecret)
    .update(canonicalizeOverlayPayload(payload), 'utf8')
    .digest('hex');

  const actualBuf = Buffer.from(signature, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
    return { valid: false, reason: 'Overlay HMAC-SHA256 signature mismatch.' };
  }

  return { valid: true, payload };
};
