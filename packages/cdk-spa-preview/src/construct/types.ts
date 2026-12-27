/** Inputs for building a signed, schema-versioned runtime-config overlay JSON artifact. */
export interface CreateRuntimeConfigOverlayOptions {
  readonly environment: string;
  readonly values: Readonly<Record<string, string>>;
  readonly signingSecret: string;
  readonly issuedAt?: string;
  readonly keyId?: string;
  readonly fileName?: string;
}

/** Signed runtime configuration overlay JSON artifact emitted for CDK asset publishing. */
export interface RuntimeConfigOverlayArtifact {
  readonly schemaVersion: string;
  readonly environment: string;
  readonly issuedAt: string;
  readonly algorithm: 'hmac-sha256';
  readonly keyId?: string;
  readonly values: Readonly<Record<string, string>>;
  readonly signature: string;
  readonly sha256: string;
  readonly json: string;
}

/** Result returned by `emitRuntimeConfigOverlayArtifact`. */
export interface EmitRuntimeConfigOverlayResult {
  readonly fileName: string;
  readonly filePath: string;
  readonly artifact: RuntimeConfigOverlayArtifact;
}
