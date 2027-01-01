import type { OVERLAY_LAYER_SOURCE } from './overlayEnums.ts';
import type { BUILT_IN_RELEASE_CHANNEL, RELEASE_CHANNEL_ERROR_CODE } from './releaseChannelEnums.ts';
import type { SECRET_LEAK_REASON } from './secretLeakEnums.ts';

/** Canonical reason code for a secret-leak diagnostic finding. */
export type SecretLeakReason = (typeof SECRET_LEAK_REASON)[keyof typeof SECRET_LEAK_REASON];

/** Diagnostic finding emitted when an ambient or explicit config entry violates secret-leak policy. */
export interface SecretLeakFinding {
  readonly key: string;
  readonly reason: SecretLeakReason;
  readonly detail: string;
}

/** Options controlling `validateEnvConfigPayload`. */
export interface ValidateEnvConfigOptions { readonly allowedKeys?: readonly string[]; readonly requireSchemaVersion?: boolean; }
/** Result returned by `validateEnvConfigPayload`. */
export interface ValidateEnvConfigResult {
  readonly valid: boolean; readonly schemaVersion: string; readonly environment: string;
  readonly values: Readonly<Record<string, string>>; readonly errors: readonly string[];
  readonly secretFindings: readonly SecretLeakFinding[];
}
/** Options controlling `resolveEnvConfigFromAllowlist`. */
export interface ResolveEnvConfigOptions {
  readonly defaults?: Readonly<Record<string, string>>; readonly requiredKeys?: readonly string[]; readonly environment?: string;
}
/** Resolved schema-versioned runtime config produced from an explicit allowlist. */
export interface ResolvedEnvConfig {
  readonly schemaVersion: string; readonly environment: string; readonly values: Readonly<Record<string, string>>;
  readonly resolvedKeys: readonly string[]; readonly defaultedKeys: readonly string[];
}

/** Result returned by `scanAmbientProcessEnv` with redacted secret key diagnostics. */
export interface AmbientEnvScanResult {
  readonly safe: boolean;
  readonly totalKeys: number;
  readonly flaggedKeys: readonly string[];
  readonly unallowlistedKeys: readonly string[];
  readonly findings: readonly SecretLeakFinding[];
}

/** Canonical runtime configuration overlay payload covered by HMAC-SHA256 signing. */
export interface RuntimeConfigOverlayPayload {
  readonly schemaVersion: string;
  readonly environment: string;
  readonly issuedAt: string;
  readonly values: Readonly<Record<string, string>>;
}

/** Options for signing a runtime configuration overlay. */
export interface SignRuntimeConfigOverlayOptions {
  readonly environment?: string;
  readonly issuedAt?: string;
  readonly keyId?: string;
}

/** Signed runtime configuration overlay artifact with deterministic HMAC-SHA256 metadata. */
export interface SignedRuntimeConfigOverlay extends RuntimeConfigOverlayPayload {
  readonly algorithm: 'hmac-sha256';
  readonly keyId?: string;
  readonly signature: string;
}

/** Result returned by `verifyRuntimeConfigOverlay`. */
export interface VerifyRuntimeConfigOverlayResult {
  readonly valid: boolean;
  readonly reason?: string;
  readonly payload?: RuntimeConfigOverlayPayload;
}

/** Supported built-in release channel names. */
export type BuiltInReleaseChannel = (typeof BUILT_IN_RELEASE_CHANNEL)[keyof typeof BUILT_IN_RELEASE_CHANNEL];
/** Machine-readable error codes emitted by release-channel validation and merging. */
export type ReleaseChannelErrorCode =
  (typeof RELEASE_CHANNEL_ERROR_CODE)[keyof typeof RELEASE_CHANNEL_ERROR_CODE];
/** Primitive value allowed in a release-channel overlay entry. */
export type OverlayPrimitive = string | number | boolean;
/** Recursive value allowed in a release-channel overlay record. */
export type OverlayValue = OverlayPrimitive | readonly OverlayPrimitive[] | OverlayRecord;
/** Precedence layer that supplied a resolved configuration key. */
export type OverlayLayerSource = (typeof OVERLAY_LAYER_SOURCE)[keyof typeof OVERLAY_LAYER_SOURCE];

/** Plain key-value configuration record used in base, channel, and environment overlays. */
export interface OverlayRecord { readonly [key: string]: OverlayValue; }

/** Input document describing `base -> channel -> env` release-channel overlays. */
export interface ReleaseChannelOverlayConfig {
  readonly schemaVersion: '1.0';
  readonly allowedChannels?: readonly string[];
  readonly base: OverlayRecord;
  readonly channels: Readonly<Record<string, OverlayRecord>>;
  readonly environments?: Readonly<Record<string, OverlayRecord>>;
}

/** Options controlling `resolveReleaseChannelOverlay`. */
export interface ResolveReleaseChannelOptions {
  readonly channel: string;
  readonly env?: string;
  readonly allowedKeys?: readonly string[];
  readonly allowedChannels?: readonly string[];
}

/** Readonly provenance map returned by `mergeOverlayLayers`. */
export interface ReadonlyOverlaySourceMap { readonly [key: string]: OverlayLayerSource; }

/** Deterministic result of merging `base -> channel -> env` overlays. */
export interface ResolvedReleaseChannel {
  readonly schemaVersion: '1.0';
  readonly channel: string;
  readonly environment: string;
  readonly precedence: readonly ['base', 'channel', 'env'];
  readonly config: OverlayRecord;
  readonly sources: ReadonlyOverlaySourceMap;
}

/** Deterministic per-channel manifest artifact with lockfile fingerprint and canonical JSON. */
export interface ReleaseChannelManifest extends ResolvedReleaseChannel {
  readonly lockfileFingerprint: string;
  readonly manifestHash: string;
  readonly json: string;
}

/** Options for emitting per-channel manifests to disk or dry-run preview. */
export interface EmitChannelManifestsOptions {
  readonly env?: string;
  readonly channels?: readonly string[];
  readonly lockfilePath?: string;
  readonly lockfileContent?: string;
  readonly lockfileFingerprint?: string;
  readonly allowedKeys?: readonly string[];
  readonly dryRun?: boolean;
}

/** Result returned by `emitChannelManifests`. */
export interface EmitChannelManifestsResult {
  readonly schemaVersion: '1.0';
  readonly environment: string;
  readonly lockfileFingerprint: string;
  readonly dryRun: boolean;
  readonly outputDir: string;
  readonly manifests: readonly ReleaseChannelManifest[];
  readonly writtenFiles: readonly string[];
}
