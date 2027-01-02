import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createLocalGitChangesetAdapter } from '../localGitChangesetAdapter.ts';

describe('createLocalGitChangesetAdapter', () => {
  it('parses numstat and unified patches using injected git runner', async () => {
    const adapter = createLocalGitChangesetAdapter({
      cwd: '/repo',
      title: 'feat: local',
      body: 'Closes #1',
      author: 'dev',
      labels: ['area:core'],
      runGit: (args) => {
        if (args[0] === 'rev-parse') return 'feat/local\n';
        if (args[1] === '--numstat') return '5\t2\tsrc/app.ts\n-\t-\tassets/logo.png\n';
        if (args[1] === '-U0') return 'diff --git a/src/app.ts b/src/app.ts\n@@ -1 +1 @@\n+hello\n';
        return '';
      },
    });

    const cs = await adapter.getChangeset({
      provider: 'local-git',
      baseRef: 'main',
      headRef: 'HEAD',
    });
    assert.equal(cs.headBranch, 'feat/local');
    assert.equal(cs.baseBranch, 'main');
    assert.equal(cs.author, 'dev');
    assert.equal(cs.changedFiles?.length, 2);
    assert.equal(cs.changedFiles?.[0]?.additions, 5);
    assert.equal(cs.changedFiles?.[0]?.deletions, 2);
    assert.match(cs.changedFiles?.[0]?.patch ?? '', /\+hello/);
    assert.equal(cs.changedFiles?.[1]?.additions, 0);
  });

  it('includes staged, unstaged, and untracked working-tree changes alongside base...HEAD', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'local-git-wt-'));
    try {
      const git = (args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
      git(['init', '-b', 'main']);
      git(['config', 'user.email', 'test@example.com']);
      git(['config', 'user.name', 'Test User']);
      fs.writeFileSync(path.join(dir, 'base.ts'), 'export const a = 1;\n');
      git(['add', '.']);
      git(['commit', '-m', 'init']);

      git(['checkout', '-b', 'feat/wt']);
      fs.writeFileSync(path.join(dir, 'committed.ts'), 'export const c = 1;\n');
      git(['add', 'committed.ts']);
      git(['commit', '-m', 'committed']);

      fs.writeFileSync(path.join(dir, 'staged.ts'), 'export const s = 1;\n');
      git(['add', 'staged.ts']);
      fs.writeFileSync(path.join(dir, 'base.ts'), 'export const a = 2;\n');
      fs.writeFileSync(path.join(dir, 'untracked.ts'), 'export const u = 1;\n');

      const adapter = createLocalGitChangesetAdapter({
        cwd: dir,
        title: 'feat: wt',
        body: 'Closes #1',
      });
      const cs = await adapter.getChangeset({
        provider: 'local-git',
        baseRef: 'main',
        headRef: 'HEAD',
      });
      const paths = (cs.changedFiles ?? []).map((f) => f.path).sort();
      assert.deepEqual(paths, ['base.ts', 'committed.ts', 'staged.ts', 'untracked.ts']);
      const untracked = cs.changedFiles?.find((f) => f.path === 'untracked.ts');
      assert.equal(untracked?.additions, 1);
      assert.match(untracked?.patch ?? '', /\+export const u = 1;/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects non-local-git provider refs', async () => {
    const adapter = createLocalGitChangesetAdapter({ cwd: '/repo', title: 't', body: 'b' });
    await assert.rejects(
      () => adapter.getChangeset({
        provider: 'github-pr',
        owner: 'a',
        repo: 'b',
        number: 1,
      }),
      /cannot handle provider "github-pr"/,
    );
  });
});
