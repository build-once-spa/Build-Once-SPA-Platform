/** Enforcement mode for `RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL` static AST checks. */
export type PortKernelMode = 'off' | 'warn' | 'enforce';

/** Optional user override for `lint.portKernel`. */
export interface LintPortKernelConfig {
  readonly mode?: PortKernelMode;
}

/** Resolved configuration for `lint.portKernel`. */
export interface ResolvedLintPortKernelConfig {
  readonly mode: PortKernelMode;
}

/** Result returned by `checkPortKernel`. */
export interface PortKernelCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly filesChecked: number;
}
