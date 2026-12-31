import type { InvariantRatchetMode } from '@build-once-spa/contracts/governance';

/** Configuration for `strictClosedParams` AST guards (`warn` default for safe rollout, `error` ratchet). */
export interface LintStrictClosedParamsConfig {
  readonly mode?: InvariantRatchetMode;
}

/** Fully resolved `strictClosedParams` AST policy consumed by `lintSingleFile` and `runRfcLint`. */
export interface ResolvedLintStrictClosedParamsConfig {
  readonly mode: InvariantRatchetMode;
}
