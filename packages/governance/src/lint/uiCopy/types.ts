import type { InvariantRatchetMode } from '@build-once-spa/contracts/governance';

/** Enforcement mode for `no-inline-ui-copy` UI text governance checks. */
export type InlineUiCopyMode = InvariantRatchetMode;

/** Optional user override for `lint.inlineUiCopy`. */
export interface LintInlineUiCopyConfig {
  readonly mode?: InlineUiCopyMode;
  readonly copyKeyTupleMode?: InlineUiCopyMode;
  readonly allowedFiles?: readonly string[];
}

/** Resolved configuration for `lint.inlineUiCopy`. */
export interface ResolvedLintInlineUiCopyConfig {
  readonly mode: InlineUiCopyMode;
  readonly copyKeyTupleMode?: InlineUiCopyMode;
  readonly allowedFiles: readonly string[];
}

/** Result returned by `checkInlineUiCopy`. */
export interface InlineUiCopyCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly filesChecked: number;
}
