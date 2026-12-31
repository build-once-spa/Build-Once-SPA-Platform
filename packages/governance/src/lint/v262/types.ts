import type { InvariantRatchetMode } from '@build-once-spa/contracts/governance';

/** Configuration for the v2.62 Distinguished-Engineer invariant validators. */
export interface LintInvariantsV262Config {
  readonly mode?: InvariantRatchetMode;
  readonly noReflectAnyEscape?: InvariantRatchetMode;
  readonly workspaceDepAndDirHygiene?: InvariantRatchetMode;
  readonly noSynonymAliases?: InvariantRatchetMode;
  readonly exhaustiveTypedRegistries?: InvariantRatchetMode;
  readonly soundTypeGuards?: InvariantRatchetMode;
  readonly lazyNonEntryRoutes?: InvariantRatchetMode;
  readonly noStaticDeferredImport?: InvariantRatchetMode;
  readonly eagerEntryRoutes?: readonly string[];
  readonly allowedFiles?: readonly string[];
  readonly allowedGhostDirs?: readonly string[];
}

/** Fully resolved v2.62 Distinguished-Engineer invariant policy consumed by `runRfcLint`. */
export interface ResolvedLintInvariantsV262Config {
  readonly mode: InvariantRatchetMode;
  readonly noReflectAnyEscape: InvariantRatchetMode;
  readonly workspaceDepAndDirHygiene: InvariantRatchetMode;
  readonly noSynonymAliases: InvariantRatchetMode;
  readonly exhaustiveTypedRegistries: InvariantRatchetMode;
  readonly soundTypeGuards: InvariantRatchetMode;
  readonly lazyNonEntryRoutes: InvariantRatchetMode;
  readonly noStaticDeferredImport: InvariantRatchetMode;
  readonly eagerEntryRoutes: readonly string[];
  readonly allowedFiles: readonly string[];
  readonly allowedGhostDirs: readonly string[];
}
