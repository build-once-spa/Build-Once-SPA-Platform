/** Diagnostic finding emitted when an ambient or explicit config entry violates secret-leak policy. */
export interface SecretLeakFinding {
  readonly key: string;
  readonly reason: 'secret-key-name' | 'secret-value-pattern';
  readonly detail: string;
}

/** Options controlling `validateEnvConfigPayload`. */
export interface ValidateEnvConfigOptions {
  readonly allowedKeys?: readonly string[];
  readonly requireSchemaVersion?: boolean;
}

/** Result returned by `validateEnvConfigPayload`. */
export interface ValidateEnvConfigResult {
  readonly valid: boolean;
  readonly schemaVersion: string;
  readonly environment: string;
  readonly values: Readonly<Record<string, string>>;
  readonly errors: readonly string[];
  readonly secretFindings: readonly SecretLeakFinding[];
}

/** Options controlling `resolveEnvConfigFromAllowlist`. */
export interface ResolveEnvConfigOptions {
  readonly defaults?: Readonly<Record<string, string>>;
  readonly requiredKeys?: readonly string[];
  readonly environment?: string;
}

/** Resolved schema-versioned runtime config produced from an explicit allowlist. */
export interface ResolvedEnvConfig {
  readonly schemaVersion: string;
  readonly environment: string;
  readonly values: Readonly<Record<string, string>>;
  readonly resolvedKeys: readonly string[];
  readonly defaultedKeys: readonly string[];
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
