import assert from 'node:assert/strict';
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

    const cs = await adapter.getChangeset({ provider: 'local-git', baseRef: 'main', headRef: 'HEAD' });
    assert.equal(cs.headBranch, 'feat/local');
    assert.equal(cs.baseBranch, 'main');
    assert.equal(cs.author, 'dev');
    assert.equal(cs.changedFiles?.length, 2);
    assert.equal(cs.changedFiles?.[0]?.additions, 5);
    assert.equal(cs.changedFiles?.[0]?.deletions, 2);
    assert.match(cs.changedFiles?.[0]?.patch ?? '', /\+hello/);
    assert.equal(cs.changedFiles?.[1]?.additions, 0);
  });

  it('rejects non-local-git provider refs', async () => {
    const adapter = createLocalGitChangesetAdapter({ cwd: '/repo', title: 't', body: 'b' });
    await assert.rejects(
      () => adapter.getChangeset({ provider: 'github-pr', owner: 'a', repo: 'b', number: 1 }),
      /cannot handle provider "github-pr"/,
    );
  });
});
