import type { InvariantRatchetMode } from '@build-once-spa/contracts/governance';

/** Enforcement mode for workspace internal package dependency-depth and cycle checks. */
export type DependencyDepthMode = InvariantRatchetMode;

/** Configuration for workspace package dependency-depth and cycle guardrails (`#447`). */
export interface LintDependencyDepthConfig {
  readonly mode?: DependencyDepthMode;
  readonly packagesDir?: string;
  readonly scope?: string;
  readonly warnDepth?: number;
  readonly maxDepth?: number;
  readonly excludePackages?: readonly string[];
}

/** Fully resolved workspace package dependency-depth policy. */
export interface ResolvedLintDependencyDepthConfig {
  readonly mode: DependencyDepthMode;
  readonly packagesDir: string;
  readonly scope?: string;
  readonly warnDepth: number;
  readonly maxDepth: number;
  readonly excludePackages: readonly string[];
}
