/** Execution mode for `workspace sync`. */
export type WorkspaceSyncMode = 'check' | 'apply';

/** Structured skip entry emitted when a safety guard prevents mutation. */
export interface WorkspaceSkippedItem {
  readonly target: string;
  readonly reason:
    | 'NOT_GIT_REPO'
    | 'DIRTY_TREE'
    | 'ACTIVE_GIT_OPERATION'
    | 'DETACHED_HEAD'
    | 'MAIN_IN_LINKED_WORKTREE'
    | 'FF_DIVERGED'
    | 'BRANCH_IN_WORKTREE'
    | 'UNMERGED_OR_ACTIVE_BRANCH';
  readonly detail: string;
}

/** Inspected local branch metadata from `git for-each-ref` and `git worktree list`. */
export interface WorkspaceBranchInfo {
  readonly name: string;
  readonly track: string;
  readonly mergedIntoMain: boolean;
  readonly worktreePath?: string;
}

/** Read-only snapshot of a git repository's worktree and branch state. */
export interface WorkspaceRepoState {
  readonly rootDir: string;
  readonly isGitRepo: boolean;
  readonly headBranch: string | null;
  readonly detached: boolean;
  readonly dirty: boolean;
  readonly activeOperation: string | null;
  readonly mainWorktreePath: string | null;
  readonly branchWorktrees: ReadonlyMap<string, string>;
  readonly branches: readonly WorkspaceBranchInfo[];
}

/** Options for `syncWorkspace`. */
export interface WorkspaceSyncOptions {
  readonly mode?: WorkspaceSyncMode;
  readonly mainBranch?: string;
  readonly fetch?: boolean;
}

/** Structured report returned by `syncWorkspace`. */
export interface WorkspaceSyncReport {
  readonly ok: boolean;
  readonly mode: WorkspaceSyncMode;
  readonly rootDir: string;
  readonly fetched: boolean;
  readonly fastForwardedMain: boolean;
  readonly switchedToMain: string | null;
  readonly prunedBranches: readonly string[];
  readonly plannedSwitchToMain: string | null;
  readonly plannedPruneBranches: readonly string[];
  readonly skipped: readonly WorkspaceSkippedItem[];
  readonly warnings: readonly string[];
}

/** Target repository or package root to inspect for uniform governance/RFC lens parity. */
export interface UniformLensTargetInput {
  readonly name?: string;
  readonly rootDir: string;
}

/** Options for `checkUniformLensParity`. */
export interface UniformLensParityOptions {
  readonly targets: readonly UniformLensTargetInput[];
  readonly governancePackageName?: string;
  readonly expectedGovernanceVersion?: string;
  readonly expectedRfcManifestPin?: string;
  readonly contextFiles?: readonly string[];
}

/** Observed governance package version and RFC manifest pins for a single target. */
export interface UniformLensTargetSnapshot {
  readonly name: string;
  readonly rootDir: string;
  readonly governanceVersion: string | null;
  readonly rfcManifestPins: Readonly<Record<string, string>>;
}

/** Finding codes emitted by `checkUniformLensParity`. */
export type UniformLensFindingCode =
  | 'GOVERNANCE_VERSION_MISMATCH'
  | 'RFC_PIN_MISMATCH'
  | 'INTRA_TARGET_RFC_PIN_DRIFT';

/** Structured parity finding returned by `checkUniformLensParity`. */
export interface UniformLensFinding {
  readonly code: UniformLensFindingCode;
  readonly target: string;
  readonly file: string;
  readonly actual: string;
  readonly expected: string;
  readonly message: string;
}

/** Structured report returned by `checkUniformLensParity`. */
export interface UniformLensParityReport {
  readonly ok: boolean;
  readonly governancePackageName: string;
  readonly expectedGovernanceVersion: string | null;
  readonly expectedRfcManifestPin: string | null;
  readonly targets: readonly UniformLensTargetSnapshot[];
  readonly findings: readonly UniformLensFinding[];
}
