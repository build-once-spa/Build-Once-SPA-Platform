import { runGit } from './gitInspect.ts';
import type { WorkspaceRepoState, WorkspaceSkippedItem, WorkspaceSyncMode } from './types.ts';

/** Checks whether `refs/remotes/origin/<mainBranch>` exists in the repository. */
const hasRemoteMain = (rootDir: string, mainBranch: string): boolean => {
  return runGit(rootDir, [
    'rev-parse',
    '--verify',
    '--quiet',
    `refs/remotes/origin/${mainBranch}`,
  ]).ok;
};

/** Attempts `--ff-only` fast-forward of `mainBranch` against `origin/<mainBranch>`. */
export const tryFastForwardMain = (
  state: WorkspaceRepoState,
  mainBranch: string,
  skipped: WorkspaceSkippedItem[],
): boolean => {
  if (!hasRemoteMain(state.rootDir, mainBranch)) return false;

  if (state.headBranch === mainBranch) {
    const ff = runGit(state.rootDir, ['merge', '--ff-only', `origin/${mainBranch}`]);
    if (!ff.ok) {
      skipped.push({
        target: mainBranch,
        reason: 'FF_DIVERGED',
        detail: ff.stderr || `Cannot fast-forward ${mainBranch}`,
      });
      return false;
    }
    return true;
  }

  if (state.mainWorktreePath && state.mainWorktreePath !== state.rootDir) {
    skipped.push({
      target: mainBranch,
      reason: 'MAIN_IN_LINKED_WORKTREE',
      detail: `${mainBranch} is checked out in linked worktree ${state.mainWorktreePath}`,
    });
    return false;
  }

  const ffRef = runGit(state.rootDir, ['fetch', 'origin', `${mainBranch}:${mainBranch}`]);
  if (!ffRef.ok) {
    skipped.push({
      target: mainBranch,
      reason: 'FF_DIVERGED',
      detail: ffRef.stderr || `Cannot fast-forward ${mainBranch}`,
    });
    return false;
  }
  return true;
};

/** Collects top-level repository blockers (active git op, dirty tree, detached HEAD). */
export const collectTopLevelBlockers = (
  state: WorkspaceRepoState,
  skipped: WorkspaceSkippedItem[],
): boolean => {
  if (state.activeOperation) {
    skipped.push({
      target: state.rootDir,
      reason: 'ACTIVE_GIT_OPERATION',
      detail: `Active git ${state.activeOperation} in progress.`,
    });
  }

  if (state.dirty) {
    skipped.push({
      target: state.rootDir,
      reason: 'DIRTY_TREE',
      detail: 'Working tree has staged, unstaged, or untracked changes.',
    });
  }

  if (state.detached) {
    skipped.push({
      target: 'HEAD',
      reason: 'DETACHED_HEAD',
      detail: 'HEAD is detached; refusing to switch or prune.',
    });
  }

  return Boolean(state.activeOperation || state.dirty || state.detached);
};

/** Evaluates and optionally prunes `[gone]` local branches not checked out in any worktree. */
export const pruneGoneBranches = (
  state: WorkspaceRepoState,
  mainBranch: string,
  plannedSwitchToMain: string | null,
  mode: WorkspaceSyncMode,
  hasTopLevelBlocker: boolean,
  skipped: WorkspaceSkippedItem[],
  warnings: string[],
): { readonly plannedPruneBranches: readonly string[]; readonly prunedBranches: readonly string[] } => {
  const plannedPruneBranches: string[] = [];
  const prunedBranches: string[] = [];

  for (const branch of state.branches) {
    if (branch.name === mainBranch) continue;

    if (branch.track !== '[gone]') {
      if (branch.name !== state.headBranch) {
        skipped.push({
          target: branch.name,
          reason: 'UNMERGED_OR_ACTIVE_BRANCH',
          detail: `Branch "${branch.name}" upstream is not [gone].`,
        });
      }
      continue;
    }

    const heldInOtherWorktree = branch.worktreePath && branch.name !== plannedSwitchToMain;
    const heldHereWithoutSwitch = branch.name === state.headBranch && branch.name !== plannedSwitchToMain;
    if (heldInOtherWorktree || heldHereWithoutSwitch) {
      skipped.push({
        target: branch.name,
        reason: 'BRANCH_IN_WORKTREE',
        detail: `Branch "${branch.name}" is checked out in worktree ${branch.worktreePath ?? state.rootDir}.`,
      });
      continue;
    }

    plannedPruneBranches.push(branch.name);
    if (mode === 'apply' && !hasTopLevelBlocker) {
      const del = runGit(state.rootDir, ['branch', '-D', branch.name]);
      if (del.ok) prunedBranches.push(branch.name);
      else warnings.push(`git branch -D ${branch.name} failed: ${del.stderr}`);
    }
  }

  return { plannedPruneBranches, prunedBranches };
};
