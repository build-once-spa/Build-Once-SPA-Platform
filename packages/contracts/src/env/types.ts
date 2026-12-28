/** Deployment and execution environment tier classification. */
export type EnvTier = 'development' | 'staging' | 'production' | 'test';

/** Immutable metadata describing the active runtime environment. */
export interface EnvDescriptor {
  readonly tier: EnvTier;
  readonly name?: string;
  readonly region?: string;
  readonly baseUrl?: string;
  readonly buildSha?: string;
}

/** Structural environment variable reader decoupled from Node `process.env`. */
export interface EnvReader {
  get(key: string): string | undefined;
  has?(key: string): boolean;
}
