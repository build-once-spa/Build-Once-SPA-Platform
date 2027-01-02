import type { EnforcementSeverity } from '@build-once-spa/contracts/governance';

/** Enforcement mode for `RFC-001-ZERO-DEP-SHARED-CONTRACTS` Wave-0 contract package checks. */
export type ZeroDepSharedContractsMode = EnforcementSeverity;

/** Configuration for `RFC-001-ZERO-DEP-SHARED-CONTRACTS` enforcement on Wave-0 contract packages. */
export interface LintZeroDepSharedContractsConfig {
  readonly mode?: ZeroDepSharedContractsMode;
  readonly contractPackages?: readonly string[];
}

/** Fully resolved `RFC-001-ZERO-DEP-SHARED-CONTRACTS` policy consumed by `runRfcLint`. */
export interface ResolvedLintZeroDepSharedContractsConfig {
  readonly mode: ZeroDepSharedContractsMode;
  readonly contractPackages: readonly string[];
}
