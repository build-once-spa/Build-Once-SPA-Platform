/** Enforcement mode for workspace internal package dependency-depth and cycle checks. */
export type DependencyDepthMode = 'off' | 'warn' | 'error';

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
