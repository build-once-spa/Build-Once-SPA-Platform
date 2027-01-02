import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as cdk from 'aws-cdk-lib';
import type { Construct } from 'constructs';
import { RUNTIME_CONFIG_SIGNING_ALGORITHM, isRuntimeConfigSigningAlgorithm } from './runtimeConfigEnums.ts';
import type {
  CreateRuntimeConfigOverlayOptions,
  EmitRuntimeConfigOverlayResult,
  RuntimeConfigOverlayArtifact,
} from './types.ts';

/** Schema version emitted by `runtimeConfigOverlay` artifacts. */
export const RUNTIME_CONFIG_SCHEMA_VERSION = '1.0.0';

export type {
  CreateRuntimeConfigOverlayOptions,
  EmitRuntimeConfigOverlayResult,
  RuntimeConfigOverlayArtifact,
};

const SAFE_KEY_RE = /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/;
const SAFE_ENV_SLUG_RE = /^[a-zA-Z0-9._-]{1,64}$/;
const SECRET_KEY_RE =
  /(?:secret|token|password|passwd|pwd|private[_-]?key|api[_-]?key|access[_-]?key|auth[_-]?key|client[_-]?secret|signing[_-]?key|credential|bearer|cookie|session[_-]?key|connection[_-]?string|database[_-]?url|dsn)/i;
const SECRET_VALUE_PATTERNS: readonly RegExp[] = [
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/,
  /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp|https?):\/\/[^/\s:@]+:[^/\s@]+@/i,
];

const assertCleanValues = (values: Readonly<Record<string, string>>): Record<string, string> => {
  const sorted: Record<string, string> = {};

  for (const key of Object.keys(values).sort()) {
    const val = values[key];
    if (!SAFE_KEY_RE.test(key)) {
      throw new Error(`Invalid runtime config key "${key}".`);
    }
    if (typeof val !== 'string') {
      throw new Error(`Runtime config value for "${key}" must be a string.`);
    }
    if (SECRET_KEY_RE.test(key) || SECRET_VALUE_PATTERNS.some((re) => re.test(val))) {
      throw new Error(`Secret-leak guard blocked runtime config key "${key}".`);
    }
    sorted[key] = val;
  }

  return sorted;
};

const canonicalPayload = (
  schemaVersion: string,
  environment: string,
  issuedAt: string,
  values: Readonly<Record<string, string>>,
): string => {
  return JSON.stringify({
    schemaVersion,
    environment,
    issuedAt,
    values,
  });
};

/** Builds a signed, schema-versioned runtime-config overlay JSON artifact with no-secret guards. */
export const createSignedRuntimeConfigOverlayArtifact = (
  options: CreateRuntimeConfigOverlayOptions,
): RuntimeConfigOverlayArtifact => {
  const environment = options.environment.trim();
  if (!SAFE_ENV_SLUG_RE.test(environment)) {
    throw new Error(`Invalid overlay environment "${options.environment}".`);
  }
  if (typeof options.signingSecret !== 'string' || options.signingSecret.trim().length < 16) {
    throw new Error('createSignedRuntimeConfigOverlayArtifact requires a signingSecret of at least 16 chars.');
  }

  const cleanValues = assertCleanValues(options.values);
  const issuedAt = options.issuedAt?.trim() || new Date().toISOString();
  const signature = createHmac('sha256', options.signingSecret)
    .update(canonicalPayload(RUNTIME_CONFIG_SCHEMA_VERSION, environment, issuedAt, cleanValues), 'utf8')
    .digest('hex');

  const body = {
    schemaVersion: RUNTIME_CONFIG_SCHEMA_VERSION,
    environment,
    issuedAt,
    algorithm: RUNTIME_CONFIG_SIGNING_ALGORITHM.HMAC_SHA256,
    ...(options.keyId?.trim() ? { keyId: options.keyId.trim() } : {}),
    values: cleanValues,
    signature,
  };
  const json = `${JSON.stringify(body, null, 2)}\n`;
  const sha256 = createHash('sha256').update(json, 'utf8').digest('hex');

  return { ...body, sha256, json };
};

/** Verifies a signed runtime-config overlay artifact using constant-time HMAC-SHA256 comparison. */
export const verifySignedRuntimeConfigOverlayArtifact = (
  artifact: RuntimeConfigOverlayArtifact,
  signingSecret: string,
): boolean => {
  if (artifact.schemaVersion !== RUNTIME_CONFIG_SCHEMA_VERSION || !isRuntimeConfigSigningAlgorithm(artifact.algorithm)) {
    return false;
  }
  if (typeof signingSecret !== 'string' || signingSecret.trim().length < 16) {
    return false;
  }

  try {
    const cleanValues = assertCleanValues(artifact.values);
    const expectedHex = createHmac('sha256', signingSecret)
      .update(canonicalPayload(artifact.schemaVersion, artifact.environment, artifact.issuedAt, cleanValues), 'utf8')
      .digest('hex');
    const actualBuf = Buffer.from(artifact.signature, 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    return actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    // Signature hex decode or secret-leak assertion fails closed.
    return false;
  }
};

/** Writes the signed runtime-config overlay JSON artifact to `outputDir`. */
export const emitRuntimeConfigOverlayArtifact = async (
  outputDir: string,
  options: CreateRuntimeConfigOverlayOptions,
): Promise<EmitRuntimeConfigOverlayResult> => {
  const artifact = createSignedRuntimeConfigOverlayArtifact(options);
  const fileName = options.fileName?.trim() || `runtime-config.${artifact.environment}.json`;
  const filePath = path.join(outputDir, fileName);

  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(filePath, artifact.json, 'utf8');
  return { fileName, filePath, artifact };
};

/** Attaches a CloudFormation output recording the overlay schema version and SHA-256 digest. */
export const attachRuntimeConfigOverlayOutput = (
  scope: Construct,
  id: string,
  artifact: RuntimeConfigOverlayArtifact,
): cdk.CfnOutput => {
  return new cdk.CfnOutput(scope, id, {
    value: `${artifact.schemaVersion}:${artifact.sha256}`,
    description: `Signed runtime-config overlay (${artifact.environment}) schema and SHA-256 digest`,
  });
};
