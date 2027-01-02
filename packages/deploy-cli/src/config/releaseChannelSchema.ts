import { RELEASE_CHANNEL_ERROR_REGISTRY } from './releaseChannelEnums.ts';
import type { BuiltInReleaseChannel, ReleaseChannelErrorCode } from './types.ts';

/** Supported schema version for release-channel overlay configs and manifests. */
export const RELEASE_CHANNEL_SCHEMA_VERSION = '1.0' as const;

/** Default built-in release channels ordered from lowest to highest stability. */
export const DEFAULT_RELEASE_CHANNELS: readonly BuiltInReleaseChannel[] = [
  'dev',
  'canary',
  'staging',
  'prod',
];

/** Structured error thrown on fail-closed release-channel validation or merge failures. */
export class ReleaseChannelConfigError extends Error {
  public readonly code: ReleaseChannelErrorCode;

  public constructor(code: ReleaseChannelErrorCode, message?: string) {
    super(message ?? RELEASE_CHANNEL_ERROR_REGISTRY[code].message);
    this.name = 'ReleaseChannelConfigError';
    this.code = code;
  }
}

/** JSON Schema (Draft 2020-12) for `ReleaseChannelOverlayConfig` (`schemaVersion: "1.0"`). */
export const RELEASE_CHANNEL_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'ReleaseChannelOverlayConfig',
  type: 'object',
  additionalProperties: false,
  required: ['schemaVersion', 'base', 'channels'],
  properties: {
    schemaVersion: { const: RELEASE_CHANNEL_SCHEMA_VERSION },
    allowedChannels: { type: 'array', items: { type: 'string', pattern: '^[a-z][a-z0-9-]{0,63}$' } },
    base: { type: 'object' },
    channels: { type: 'object', additionalProperties: { type: 'object' } },
    environments: { type: 'object', additionalProperties: { type: 'object' } },
  },
} as const;
