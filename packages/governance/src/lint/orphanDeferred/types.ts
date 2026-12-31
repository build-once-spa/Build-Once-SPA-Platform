import type { ORPHAN_DEFERRED_MODE } from '#config/defaults/orphanDeferredDefaults.ts';

/** Enforcement mode for `ORPHAN_DEFERRED_MODULE` AST/graph guard. */
export type OrphanDeferredMode = (typeof ORPHAN_DEFERRED_MODE)[keyof typeof ORPHAN_DEFERRED_MODE];

/** Configuration for detecting orphaned deferred modules and generic `deferred/` lifecycle buckets. */
export interface LintOrphanDeferredConfig {
  readonly mode?: OrphanDeferredMode;
  readonly deferredDirNames?: readonly string[];
  readonly deferredSubpathPrefixes?: readonly string[];
  readonly flagGenericDeferredBucket?: boolean;
  readonly allowedFiles?: readonly string[];
}

/** Fully resolved `ORPHAN_DEFERRED_MODULE` policy consumed by `runRfcLint`. */
export interface ResolvedLintOrphanDeferredConfig {
  readonly mode: OrphanDeferredMode;
  readonly deferredDirNames: readonly string[];
  readonly deferredSubpathPrefixes: readonly string[];
  readonly flagGenericDeferredBucket: boolean;
  readonly allowedFiles: readonly string[];
}

/** Structured result returned by `checkOrphanDeferredModules`. */
export interface OrphanDeferredCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly filesChecked: number;
}
