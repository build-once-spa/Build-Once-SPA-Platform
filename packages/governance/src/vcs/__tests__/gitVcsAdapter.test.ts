import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGitVcsAdapter } from '../gitVcsAdapter.ts';

describe('gitVcsAdapter', () => {
  it('resolves head, tree, branch, cleanliness, and changed files via git runner', () => {
    const vcs = createGitVcsAdapter((args) => {
      if (args[0] === 'rev-parse' && args[1] === 'HEAD') return 'abc123';
      if (args[0] === 'rev-parse' && args[1] === 'HEAD^{tree}') return 'tree456';
      if (args[0] === 'rev-parse' && args[1] === '--abbrev-ref') return 'feat/test';
      if (args[0] === 'status') return '';
      if (args[0] === 'diff') return 'a.ts\nb.ts\n';
      return null;
    });

    assert.equal(vcs.kind, 'git');
    assert.equal(vcs.resolveHeadSha('/repo'), 'abc123');
    assert.equal(vcs.resolveTreeSha('/repo'), 'tree456');
    assert.equal(vcs.resolveBranch('/repo'), 'feat/test');
    assert.equal(vcs.isWorkingTreeClean('/repo'), true);
    assert.deepEqual(vcs.listChangedFiles('/repo', 'origin/main'), ['a.ts', 'b.ts']);
  });

  it('returns null and dirty status when git runner fails or reports changes', () => {
    const vcs = createGitVcsAdapter((args) => (args[0] === 'status' ? ' M a.ts' : null));
    assert.equal(vcs.resolveHeadSha('/repo'), null);
    assert.equal(vcs.isWorkingTreeClean('/repo'), false);
    assert.deepEqual(vcs.listChangedFiles('/repo'), []);
  });
});
