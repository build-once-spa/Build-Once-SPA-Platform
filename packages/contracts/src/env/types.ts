import type { ENV_TIER, OVERLAY_SOURCE } from './enums.ts';

/** Deployment and execution environment tier classification. */
export type EnvTier = (typeof ENV_TIER)[keyof typeof ENV_TIER];

/** Precedence layer that supplied a resolved configuration or workload field. */
export type OverlaySource = (typeof OVERLAY_SOURCE)[keyof typeof OVERLAY_SOURCE];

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
