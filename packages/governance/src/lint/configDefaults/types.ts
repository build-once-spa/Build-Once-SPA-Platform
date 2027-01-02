import type { InvariantRatchetMode } from '@build-once-spa/contracts/governance';

/** Enforcement mode for `no-repeated-config-defaults` AST checks. */
export type ConfigDefaultsMode = InvariantRatchetMode;

/** Optional user override for `lint.configDefaults`. */
export interface LintConfigDefaultsConfig {
  readonly mode?: ConfigDefaultsMode;
  readonly allowedFiles?: readonly string[];
}

/** Resolved configuration for `lint.configDefaults`. */
export interface ResolvedLintConfigDefaultsConfig {
  readonly mode: ConfigDefaultsMode;
  readonly allowedFiles: readonly string[];
}

/** Result returned by `checkRepeatedConfigDefaults`. */
export interface ConfigDefaultsCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly filesChecked: number;
}
