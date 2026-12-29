import {
  CONFIG_SCHEMA_VERSION,
  SECRET_KEY_RE,
  detectSecretLeak,
  validateEnvConfigPayload,
} from './configSecretsGuard.ts';
import {
  signRuntimeConfigOverlay,
  verifyRuntimeConfigOverlay,
} from './configOverlaySigner.ts';
import type {
  AmbientEnvScanResult,
  ResolveEnvConfigOptions,
  ResolvedEnvConfig,
  SecretLeakFinding,
} from './types.ts';

export {
  CONFIG_SCHEMA_VERSION,
  detectSecretLeak,
  signRuntimeConfigOverlay,
  validateEnvConfigPayload,
  verifyRuntimeConfigOverlay,
};
export type {
  AmbientEnvScanResult,
  ResolveEnvConfigOptions,
  ResolvedEnvConfig,
  RuntimeConfigOverlayPayload,
  SecretLeakFinding,
  SignRuntimeConfigOverlayOptions,
  SignedRuntimeConfigOverlay,
  ValidateEnvConfigOptions,
  ValidateEnvConfigResult,
  VerifyRuntimeConfigOverlayResult,
} from './types.ts';

const SAFE_CONFIG_KEY_RE = /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/;

/**
 * Resolves only explicitly allowlisted keys from an injected environment map, blocking
 * secret keys/values and applying explicit defaults and required-key checks.
 */
export const resolveEnvConfigFromAllowlist = (
  env: Readonly<Record<string, string | undefined>>,
  allowlist: readonly string[],
  options: ResolveEnvConfigOptions = {},
): ResolvedEnvConfig => {
  if (!Array.isArray(allowlist) || allowlist.length === 0) {
    throw new Error('resolveEnvConfigFromAllowlist requires a non-empty allowlist.');
  }

  const values: Record<string, string> = {};
  const resolvedKeys: string[] = [];
  const defaultedKeys: string[] = [];

  for (const rawKey of allowlist) {
    const key = rawKey.trim();
    if (!SAFE_CONFIG_KEY_RE.test(key)) {
      throw new Error(`Invalid allowlist key "${rawKey}".`);
    }
    if (SECRET_KEY_RE.test(key)) {
      throw new Error(`Secret-leak blocked: allowlist cannot include restricted key "${key}".`);
    }

    const envValue = env[key];
    const hasEnvValue = typeof envValue === 'string' && envValue.trim().length > 0;
    const defaultValue = options.defaults?.[key];

    if (hasEnvValue) {
      const trimmed = envValue.trim();
      const leak = detectSecretLeak(key, trimmed);
      if (leak) throw new Error(`Secret-leak blocked on "${key}": ${leak.detail}`);
      values[key] = trimmed;
      resolvedKeys.push(key);
    } else if (typeof defaultValue === 'string') {
      const leak = detectSecretLeak(key, defaultValue);
      if (leak) throw new Error(`Secret-leak blocked on default "${key}": ${leak.detail}`);
      values[key] = defaultValue;
      defaultedKeys.push(key);
    }
  }

  for (const reqKey of options.requiredKeys ?? []) {
    if (values[reqKey] === undefined) {
      throw new Error(`Missing required allowlisted config key "${reqKey}".`);
    }
  }

  return {
    schemaVersion: CONFIG_SCHEMA_VERSION,
    environment: options.environment?.trim() || 'default',
    values,
    resolvedKeys,
    defaultedKeys,
  };
};

/**
 * Scans an injected environment map for secret-bearing keys/values and keys outside
 * an optional allowlist without echoing any raw secret values.
 */
export const scanAmbientProcessEnv = (
  env: Readonly<Record<string, string | undefined>>,
  allowlist?: readonly string[],
): AmbientEnvScanResult => {
  const allowSet = allowlist ? new Set(allowlist) : null;
  const flaggedKeys: string[] = [];
  const unallowlistedKeys: string[] = [];
  const findings: SecretLeakFinding[] = [];
  const entries = Object.entries(env);

  for (const [key, rawVal] of entries) {
    if (allowSet && !allowSet.has(key)) unallowlistedKeys.push(key);
    const finding = detectSecretLeak(key, rawVal ?? '');
    if (finding) {
      flaggedKeys.push(key);
      findings.push(finding);
    }
  }

  return {
    safe: findings.length === 0,
    totalKeys: entries.length,
    flaggedKeys,
    unallowlistedKeys,
    findings,
  };
};
