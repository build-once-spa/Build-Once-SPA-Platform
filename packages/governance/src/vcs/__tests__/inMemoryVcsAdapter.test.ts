import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInMemoryVcsAdapter } from '../inMemoryVcsAdapter.ts';

describe('inMemoryVcsAdapter', () => {
  it('exposes and updates in-memory VCS state deterministically', () => {
    const vcs = createInMemoryVcsAdapter({ branch: 'feat/620', clean: true });
    assert.equal(vcs.kind, 'memory');
    assert.equal(vcs.resolveBranch('/repo'), 'feat/620');
    assert.equal(vcs.isWorkingTreeClean('/repo'), true);

    vcs.setState({ clean: false, changedFiles: ['src/a.ts'], treeSha: 'deadbeef' });
    assert.equal(vcs.isWorkingTreeClean('/repo'), false);
    assert.deepEqual(vcs.listChangedFiles('/repo'), ['src/a.ts']);
    assert.equal(vcs.resolveTreeSha('/repo'), 'deadbeef');
  });
});
