import type { EnforcementSeverity } from '@build-once-spa/contracts/governance';

/** Rollout mode for `RFC-001-NO-TEST-OR-MOCK-IN-PROD-BUNDLE` (`warn` default, `enforce` / `off`). */
type ProdBundlePurityMode = EnforcementSeverity;

/** Configurable policy for static AST + `tsconfig` production bundle purity checks. */
export interface LintProdBundlePurityConfig {
  readonly mode?: ProdBundlePurityMode;
  readonly allowMockImports?: readonly string[];
  readonly forbiddenPackages?: readonly string[];
}

/** Fully resolved policy consumed by `checkProdBundlePurity`. */
export interface ResolvedLintProdBundlePurityConfig {
  readonly mode: ProdBundlePurityMode;
  readonly allowMockImports: readonly string[];
  readonly forbiddenPackages: readonly string[];
}

/** Result returned by `checkProdBundlePurity`. */
export interface ProdBundlePurityCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly filesChecked: number;
}
