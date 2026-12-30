import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { inspectWorkspaceRepo } from '../gitInspect.ts';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('gitInspect', () => {
  it('returns isGitRepo=false for non-git directories', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'git-inspect-'));
    tempDirs.push(dir);
    const nonGit = inspectWorkspaceRepo(dir);
    assert.equal(nonGit.isGitRepo, false);
  });

  it('inspects worktrees, dirty status, and active rebase marker', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'git-inspect-repo-'));
    tempDirs.push(root);
    execFileSync('git', ['init', '--initial-branch=main'], { cwd: root });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root });
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root });
    fs.writeFileSync(path.join(root, 'a.txt'), 'a\n');
    execFileSync('git', ['add', 'a.txt'], { cwd: root });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: root });

    const clean = inspectWorkspaceRepo(root);
    assert.equal(clean.isGitRepo, true);
    assert.equal(clean.headBranch, 'main');
    assert.equal(clean.dirty, false);
    assert.equal(clean.activeOperation, null);
    assert.equal(clean.mainWorktreePath, fs.realpathSync(root));

    fs.mkdirSync(path.join(root, '.git', 'rebase-merge'));
    const rebasing = inspectWorkspaceRepo(root);
    assert.equal(rebasing.activeOperation, 'rebase');
  });
});
