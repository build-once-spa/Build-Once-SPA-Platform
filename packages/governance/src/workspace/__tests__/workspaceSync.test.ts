import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';
import { syncWorkspace } from '../workspaceSync.ts';

const tempDirs: string[] = [];

const makeTempDir = (prefix: string): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
};

const git = (cwd: string, args: readonly string[]): string => {
  return execFileSync('git', [...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
};

const initRepoWithBareOrigin = (): { bareDir: string; repoDir: string } => {
  const root = makeTempDir('ws-sync-');
  const bareDir = path.join(root, 'origin.git');
  const repoDir = path.join(root, 'repo');

  fs.mkdirSync(bareDir);
  git(bareDir, ['init', '--bare', '--initial-branch=main']);

  git(root, ['clone', bareDir, 'repo']);
  git(repoDir, ['config', 'user.email', 'test@example.com']);
  git(repoDir, ['config', 'user.name', 'Test User']);
  fs.writeFileSync(path.join(repoDir, 'README.md'), 'init\n');
  git(repoDir, ['add', 'README.md']);
  git(repoDir, ['commit', '-m', 'init']);
  git(repoDir, ['push', '-u', 'origin', 'main']);

  return { bareDir, repoDir };
};

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('syncWorkspace', () => {
  it('defaults to read-only --check and applies ff-only, switch [gone] to main, and prune [gone]', () => {
    const { bareDir, repoDir } = initRepoWithBareOrigin();

    // Create feature branch, push, then delete on origin so upstream becomes [gone].
    git(repoDir, ['checkout', '-b', 'feat/done']);
    fs.writeFileSync(path.join(repoDir, 'a.txt'), 'a\n');
    git(repoDir, ['add', 'a.txt']);
    git(repoDir, ['commit', '-m', 'feat']);
    git(repoDir, ['push', '-u', 'origin', 'feat/done']);
    git(bareDir, ['branch', '-D', 'feat/done']);

    // Advance origin/main from a second clone so local main needs --ff-only.
    const root = path.dirname(repoDir);
    const secondDir = path.join(root, 'second');
    git(root, ['clone', bareDir, 'second']);
    git(secondDir, ['config', 'user.email', 'test@example.com']);
    git(secondDir, ['config', 'user.name', 'Test User']);
    fs.writeFileSync(path.join(secondDir, 'b.txt'), 'b\n');
    git(secondDir, ['add', 'b.txt']);
    git(secondDir, ['commit', '-m', 'main advance']);
    git(secondDir, ['push', 'origin', 'main']);

    // Fetch --prune first for check-mode dry run inspection.
    git(repoDir, ['fetch', '--prune', 'origin']);

    const checkReport = syncWorkspace(repoDir, { mode: 'check', fetch: false });
    assert.equal(checkReport.ok, true);
    assert.equal(checkReport.plannedSwitchToMain, 'feat/done');
    assert.deepEqual(checkReport.plannedPruneBranches, ['feat/done']);
    assert.equal(checkReport.switchedToMain, null);
    assert.deepEqual(checkReport.prunedBranches, []);
    assert.equal(git(repoDir, ['branch', '--show-current']), 'feat/done');

    const applyReport = syncWorkspace(repoDir, { mode: 'apply' });
    assert.equal(applyReport.ok, true);
    assert.equal(applyReport.fetched, true);
    assert.equal(applyReport.switchedToMain, 'main');
    assert.equal(applyReport.fastForwardedMain, true);
    assert.deepEqual(applyReport.prunedBranches, ['feat/done']);
    assert.equal(git(repoDir, ['branch', '--show-current']), 'main');
    assert.equal(fs.existsSync(path.join(repoDir, 'b.txt')), true);
  });

  it('skips dirty trees, detached HEAD, and active git operations', () => {
    const { repoDir } = initRepoWithBareOrigin();

    // Dirty tree (untracked file)
    fs.writeFileSync(path.join(repoDir, 'dirty.txt'), 'x\n');
    const dirtyReport = syncWorkspace(repoDir, { mode: 'apply', fetch: false });
    assert.ok(dirtyReport.skipped.some((s) => s.reason === 'DIRTY_TREE'));
    fs.unlinkSync(path.join(repoDir, 'dirty.txt'));

    // Detached HEAD
    git(repoDir, ['checkout', '--detach', 'HEAD']);
    const detachedReport = syncWorkspace(repoDir, { mode: 'apply', fetch: false });
    assert.ok(detachedReport.skipped.some((s) => s.reason === 'DETACHED_HEAD'));
    git(repoDir, ['checkout', 'main']);

    // Active rebase/merge marker
    const gitDir = path.resolve(repoDir, git(repoDir, ['rev-parse', '--git-dir']));
    fs.writeFileSync(path.join(gitDir, 'MERGE_HEAD'), 'deadbeef\n');
    const opReport = syncWorkspace(repoDir, { mode: 'apply', fetch: false });
    assert.ok(opReport.skipped.some((s) => s.reason === 'ACTIVE_GIT_OPERATION'));
    fs.unlinkSync(path.join(gitDir, 'MERGE_HEAD'));
  });

  it('skips branches held in linked worktrees, diverged main, and non-[gone] WIP branches', () => {
    const { bareDir, repoDir } = initRepoWithBareOrigin();

    // Create a [gone] branch checked out in a linked worktree + an active WIP branch.
    git(repoDir, ['checkout', '-b', 'feat/wt-held']);
    git(repoDir, ['push', '-u', 'origin', 'feat/wt-held']);
    git(bareDir, ['branch', '-D', 'feat/wt-held']);
    git(repoDir, ['checkout', '-b', 'feat/wip']);
    git(repoDir, ['checkout', 'main']);

    const wtDir = makeTempDir('ws-wt-');
    git(repoDir, ['worktree', 'add', wtDir, 'feat/wt-held']);

    // Diverge local main from origin/main.
    fs.writeFileSync(path.join(repoDir, 'local.txt'), 'local\n');
    git(repoDir, ['add', 'local.txt']);
    git(repoDir, ['commit', '-m', 'local diverge']);

    const root = path.dirname(repoDir);
    const secondDir = path.join(root, 'second2');
    git(root, ['clone', bareDir, 'second2']);
    git(secondDir, ['config', 'user.email', 'test@example.com']);
    git(secondDir, ['config', 'user.name', 'Test User']);
    fs.writeFileSync(path.join(secondDir, 'remote.txt'), 'remote\n');
    git(secondDir, ['add', 'remote.txt']);
    git(secondDir, ['commit', '-m', 'remote diverge']);
    git(secondDir, ['push', 'origin', 'main']);

    const report = syncWorkspace(repoDir, { mode: 'apply' });
    assert.ok(report.skipped.some((s) => s.reason === 'FF_DIVERGED' && s.target === 'main'));
    assert.ok(report.skipped.some((s) => s.reason === 'BRANCH_IN_WORKTREE' && s.target === 'feat/wt-held'));
    assert.ok(report.skipped.some((s) => s.reason === 'UNMERGED_OR_ACTIVE_BRANCH' && s.target === 'feat/wip'));

    // Also verify MAIN_IN_LINKED_WORKTREE when running from the linked worktree.
    const wtReport = syncWorkspace(wtDir, { mode: 'apply', fetch: false });
    assert.ok(wtReport.skipped.some((s) => s.reason === 'MAIN_IN_LINKED_WORKTREE'));
  });

  it('wires into CLI with --check/--apply/--root/--compact', async () => {
    const { repoDir } = initRepoWithBareOrigin();
    const res = await dispatchGovernanceCli([
      'workspace',
      'sync',
      '--check',
      '--root',
      repoDir,
      '--compact',
    ]);
    assert.equal(res.ok, true);
    assert.match(res.rawText ?? '', /^PASS workspace sync \(check\):/);

    const bad = await dispatchGovernanceCli([
      'workspace',
      'sync',
      '--check',
      '--apply',
      '--root',
      repoDir,
    ]);
    assert.equal(bad.ok, false);
    assert.equal(bad.statusCode, 400);
  });
});
