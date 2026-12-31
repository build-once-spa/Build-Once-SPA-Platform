/** Enforcement mode for `RFC-001-TOTAL-COUPLED-REGISTRIES` static AST checks. */
export type TotalCoupledRegistriesMode = 'off' | 'warn' | 'enforce';

/** Configuration for `lint.totalCoupledRegistries` static enforcement. */
export interface LintTotalCoupledRegistriesConfig {
  readonly mode?: TotalCoupledRegistriesMode;
}

/** Fully resolved `lint.totalCoupledRegistries` policy consumed by `runRfcLint`. */
export interface ResolvedLintTotalCoupledRegistriesConfig {
  readonly mode: TotalCoupledRegistriesMode;
}

/** Result returned by `checkTotalCoupledRegistries`. */
export interface TotalCoupledRegistriesCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly filesChecked: number;
}
