import { detectSecretLeak } from './configSecretsGuard.ts';
import { RELEASE_CHANNEL_ERROR_CODE } from './releaseChannelEnums.ts';
import {
  DEFAULT_RELEASE_CHANNELS,
  RELEASE_CHANNEL_SCHEMA_VERSION,
  ReleaseChannelConfigError,
} from './releaseChannelSchema.ts';
import type {
  OverlayRecord,
  OverlayValue,
  ReleaseChannelOverlayConfig,
} from './types.ts';

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const SAFE_SLUG_RE = /^[a-z][a-z0-9-]{0,63}$/;
const SAFE_KEY_RE = /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/;
const TOP_LEVEL_KEYS = new Set([
  'schemaVersion',
  'allowedChannels',
  'base',
  'channels',
  'environments',
]);

const validateOverlayValue = (pathKey: string, value: unknown, allowedKeys?: ReadonlySet<string>): OverlayValue => {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    const leak = detectSecretLeak(pathKey, String(value));
    if (leak) throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.SECRET_LEAK, leak.detail);
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item, idx) => {
      if (typeof item !== 'string' && typeof item !== 'number' && typeof item !== 'boolean') {
        throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA, `Array item "${pathKey}[${idx}]" must be primitive.`);
      }
      const leak = detectSecretLeak(pathKey, String(item));
      if (leak) throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.SECRET_LEAK, leak.detail);
      return item;
    });
  }

  if (isPlainObject(value)) return validateOverlayRecord(value, pathKey, allowedKeys);
  throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA, `Unsupported value type at "${pathKey}".`);
};

const validateOverlayRecord = (
  raw: unknown,
  contextLabel: string,
  allowedKeys?: ReadonlySet<string>,
): OverlayRecord => {
  if (!isPlainObject(raw)) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA, `"${contextLabel}" must be a plain JSON object.`);
  }

  const out: Record<string, OverlayValue> = {};
  for (const key of Object.keys(raw).sort()) {
    if (!SAFE_KEY_RE.test(key)) {
      throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA, `Invalid config key "${key}" in "${contextLabel}".`);
    }

    if (allowedKeys && contextLabel === 'base' && !allowedKeys.has(key)) {
      throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.UNKNOWN_KEY, `Unknown config key "${key}" in "${contextLabel}".`);
    }

    const isRootSection =
      contextLabel === 'base' || contextLabel.startsWith('channels.') || contextLabel.startsWith('environments.');
    const fullKey = isRootSection ? key : `${contextLabel}.${key}`;
    out[key] = validateOverlayValue(fullKey, raw[key], allowedKeys);
  }

  return out;
};

const resolveAllowedChannels = (rawAllowed: unknown, fallback?: readonly string[]): readonly string[] => {
  if (rawAllowed === undefined) return fallback ?? DEFAULT_RELEASE_CHANNELS;
  if (!Array.isArray(rawAllowed) || rawAllowed.length === 0) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA, '"allowedChannels" must be a non-empty string array.');
  }

  const list: string[] = [];
  for (const ch of rawAllowed) {
    if (typeof ch !== 'string' || !SAFE_SLUG_RE.test(ch)) {
      throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_CHANNEL, `Invalid channel slug "${String(ch)}" in allowedChannels.`);
    }
    list.push(ch);
  }

  return list;
};

/** Validates an untrusted release-channel overlay config document (fail-closed). */
export const validateReleaseChannelConfig = (
  raw: unknown,
  options: { allowedChannels?: readonly string[]; allowedKeys?: readonly string[] } = {},
): ReleaseChannelOverlayConfig => {
  if (!isPlainObject(raw)) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA, 'Release-channel config must be a JSON object.');
  }

  for (const key of Object.keys(raw)) {
    if (!TOP_LEVEL_KEYS.has(key)) {
      throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.UNKNOWN_KEY, `Unknown top-level key "${key}" in release-channel config.`);
    }
  }

  if (raw['schemaVersion'] !== RELEASE_CHANNEL_SCHEMA_VERSION) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA, `Unsupported schemaVersion "${String(raw['schemaVersion'])}".`);
  }

  const configuredChannels = resolveAllowedChannels(raw['allowedChannels'], options.allowedChannels);
  const allowedSet = new Set(configuredChannels);
  const allowedKeysSet = options.allowedKeys ? new Set(options.allowedKeys) : undefined;
  const base = validateOverlayRecord(raw['base'], 'base', allowedKeysSet);

  const rawChannels = raw['channels'];
  if (!isPlainObject(rawChannels) || Object.keys(rawChannels).length === 0) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA, '"channels" must be a non-empty object.');
  }

  const channels: Record<string, OverlayRecord> = {};
  for (const ch of Object.keys(rawChannels).sort()) {
    if (!SAFE_SLUG_RE.test(ch) || !allowedSet.has(ch)) {
      throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_CHANNEL, `Invalid or disallowed channel "${ch}".`);
    }
    channels[ch] = validateOverlayRecord(rawChannels[ch], `channels.${ch}`, allowedKeysSet);
  }

  const rawEnvs = raw['environments'];
  if (rawEnvs === undefined) {
    return {
      schemaVersion: RELEASE_CHANNEL_SCHEMA_VERSION,
      allowedChannels: configuredChannels,
      base,
      channels,
    };
  }
  if (!isPlainObject(rawEnvs)) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA, '"environments" must be a plain JSON object.');
  }

  const environments: Record<string, OverlayRecord> = {};
  for (const envName of Object.keys(rawEnvs).sort()) {
    if (!SAFE_SLUG_RE.test(envName)) {
      throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_ENV, `Invalid environment slug "${envName}".`);
    }
    environments[envName] = validateOverlayRecord(rawEnvs[envName], `environments.${envName}`, allowedKeysSet);
  }

  return {
    schemaVersion: RELEASE_CHANNEL_SCHEMA_VERSION,
    allowedChannels: configuredChannels,
    base,
    channels,
    environments,
  };
};
