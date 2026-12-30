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
