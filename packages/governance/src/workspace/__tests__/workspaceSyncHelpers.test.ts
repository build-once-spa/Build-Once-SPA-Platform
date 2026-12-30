import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorkspaceRepoState, WorkspaceSkippedItem } from '../types.ts';
import { collectTopLevelBlockers } from '../workspaceSyncHelpers.ts';

describe('workspaceSyncHelpers', () => {
  it('collects structured blockers for active operation, dirty tree, and detached HEAD', () => {
    const state: WorkspaceRepoState = {
      rootDir: '/tmp/repo',
      isGitRepo: true,
      headBranch: null,
      detached: true,
      dirty: true,
      activeOperation: 'rebase',
      mainWorktreePath: null,
      branchWorktrees: new Map(),
      branches: [],
    };
    const skipped: WorkspaceSkippedItem[] = [];
    const blocked = collectTopLevelBlockers(state, skipped);

    assert.equal(blocked, true);
    assert.deepEqual(
      skipped.map((s) => s.reason),
      ['ACTIVE_GIT_OPERATION', 'DIRTY_TREE', 'DETACHED_HEAD'],
    );
  });
});
