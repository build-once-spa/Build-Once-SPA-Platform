import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInMemoryVcsAdapter } from '../inMemoryVcsAdapter.ts';
import { isProtectedVcsRef } from '../protectedRef.ts';

describe('protectedRef', () => {
  it('matches main, master, release/*, and refs/heads/* prefixes', () => {
    assert.equal(isProtectedVcsRef('main'), true);
    assert.equal(isProtectedVcsRef('refs/heads/master'), true);
    assert.equal(isProtectedVcsRef('release/v1.0'), true);
    assert.equal(isProtectedVcsRef('feat/620-s2'), false);
    assert.equal(isProtectedVcsRef(null), false);
  });

  it('supports VcsPort.isProtectedRef on inMemoryVcsAdapter', () => {
    const vcs = createInMemoryVcsAdapter({ branch: 'main' });
    assert.equal(vcs.isProtectedRef('.'), true);
    assert.equal(vcs.isProtectedRef('.', 'feat/branch'), false);
    vcs.setState({ branch: 'feat/620-s2' });
    assert.equal(vcs.isProtectedRef('.'), false);
  });
});
