import path from 'node:path';
import { inspectWorkspaceRepo, runGit } from './gitInspect.ts';
import type {
  WorkspaceSkippedItem,
  WorkspaceSyncOptions,
  WorkspaceSyncReport,
} from './types.ts';
import {
  collectTopLevelBlockers,
  pruneGoneBranches,
  tryFastForwardMain,
} from './workspaceSyncHelpers.ts';

/** Evaluates or applies safe workspace sync (`fetch --prune`, ff `main`, switch clean `[gone]`/merged, prune `[gone]`). */
export const syncWorkspace = (
  rootDir: string,
  options: WorkspaceSyncOptions = {},
): WorkspaceSyncReport => {
  const mode = options.mode ?? 'check';
  const mainBranch = options.mainBranch ?? 'main';
  const shouldFetch = options.fetch ?? true;
  const resolvedRoot = path.resolve(rootDir);
  const skipped: WorkspaceSkippedItem[] = [];
  const warnings: string[] = [];

  let state = inspectWorkspaceRepo(resolvedRoot, mainBranch);
  if (!state.isGitRepo) {
    skipped.push({
      target: resolvedRoot,
      reason: 'NOT_GIT_REPO',
      detail: 'Target directory is not a git repository.',
    });
    return {
      ok: false,
      mode,
      rootDir: resolvedRoot,
      fetched: false,
      fastForwardedMain: false,
      switchedToMain: null,
      prunedBranches: [],
      plannedSwitchToMain: null,
      plannedPruneBranches: [],
      skipped,
      warnings,
    };
  }

  const hasTopLevelBlocker = collectTopLevelBlockers(state, skipped);
  let fetched = false;

  if (mode === 'apply' && shouldFetch && !state.activeOperation) {
    const fetchRes = runGit(resolvedRoot, ['fetch', '--prune', 'origin']);
    if (fetchRes.ok) {
      fetched = true;
      state = inspectWorkspaceRepo(resolvedRoot, mainBranch);
    } else {
      warnings.push(`git fetch --prune origin failed: ${fetchRes.stderr}`);
    }
  }

  let fastForwardedMain = false;
  if (mode === 'apply' && !hasTopLevelBlocker) {
    fastForwardedMain = tryFastForwardMain(state, mainBranch, skipped);
  }

  let plannedSwitchToMain: string | null = null;
  let switchedToMain: string | null = null;
  const currentBranch = state.branches.find((b) => b.name === state.headBranch);

  if (!hasTopLevelBlocker && state.headBranch && state.headBranch !== mainBranch) {
    const canSwitch = currentBranch?.track === '[gone]' || currentBranch?.mergedIntoMain === true;
    if (!canSwitch) {
      skipped.push({
        target: state.headBranch,
        reason: 'UNMERGED_OR_ACTIVE_BRANCH',
        detail: `Checked-out branch "${state.headBranch}" is neither [gone] nor merged into ${mainBranch}.`,
      });
    } else if (state.mainWorktreePath && state.mainWorktreePath !== resolvedRoot) {
      skipped.push({
        target: mainBranch,
        reason: 'MAIN_IN_LINKED_WORKTREE',
        detail: `Cannot switch to ${mainBranch} because it is checked out at ${state.mainWorktreePath}.`,
      });
    } else {
      plannedSwitchToMain = state.headBranch;
      if (mode === 'apply') {
        const co = runGit(resolvedRoot, ['checkout', mainBranch]);
        if (co.ok) {
          switchedToMain = mainBranch;
          if (!fastForwardedMain) {
            fastForwardedMain = tryFastForwardMain(inspectWorkspaceRepo(resolvedRoot, mainBranch), mainBranch, skipped);
          }
          state = inspectWorkspaceRepo(resolvedRoot, mainBranch);
        } else {
          warnings.push(`git checkout ${mainBranch} failed: ${co.stderr}`);
        }
      }
    }
  }

  const { plannedPruneBranches, prunedBranches } = pruneGoneBranches(
    state,
    mainBranch,
    plannedSwitchToMain,
    mode,
    hasTopLevelBlocker,
    skipped,
    warnings,
  );

  return {
    ok: warnings.length === 0,
    mode,
    rootDir: resolvedRoot,
    fetched,
    fastForwardedMain,
    switchedToMain,
    prunedBranches,
    plannedSwitchToMain,
    plannedPruneBranches,
    skipped,
    warnings,
  };
};
