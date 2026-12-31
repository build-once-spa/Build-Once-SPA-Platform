/** Rollout mode for v2.62 Distinguished-Engineer invariant checks (`warn` default for safe rollout, `error` ratchet). */
type InvariantRatchetMode = 'off' | 'warn' | 'error';

/** Configuration for the v2.62 Distinguished-Engineer invariant validators. */
export interface LintInvariantsV262Config {
  readonly mode?: InvariantRatchetMode;
  readonly noReflectAnyEscape?: InvariantRatchetMode;
  readonly workspaceDepAndDirHygiene?: InvariantRatchetMode;
  readonly noSynonymAliases?: InvariantRatchetMode;
  readonly exhaustiveTypedRegistries?: InvariantRatchetMode;
  readonly soundTypeGuards?: InvariantRatchetMode;
  readonly lazyNonEntryRoutes?: InvariantRatchetMode;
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
  readonly eagerEntryRoutes: readonly string[];
  readonly allowedFiles: readonly string[];
  readonly allowedGhostDirs: readonly string[];
}
