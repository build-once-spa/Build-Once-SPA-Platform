import type { EnforcementSeverity } from '@build-once-spa/contracts/governance';

/** Enforcement mode for `RFC-001-ATOMIC-HYDRATION` static AST and CSS stability checks. */
export type AtomicHydrationMode = EnforcementSeverity;

/** Configuration for `lint.atomicHydrationAndRouteCommit` static enforcement. */
export interface LintAtomicHydrationConfig {
  readonly mode?: AtomicHydrationMode;
}

/** Fully resolved `lint.atomicHydrationAndRouteCommit` policy consumed by `runRfcLint`. */
export interface ResolvedLintAtomicHydrationConfig {
  readonly mode: AtomicHydrationMode;
}

/** Result returned by `checkAtomicHydrationAndRouteCommit`. */
export interface AtomicHydrationCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly filesChecked: number;
}
