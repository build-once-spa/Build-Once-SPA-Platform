import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { VCS_DEFAULTS } from '../vcsDefaults.ts';

describe('VCS_DEFAULTS', () => {
  it('exposes frozen canonical Git base and head refs', () => {
    assert.equal(Object.isFrozen(VCS_DEFAULTS), true);
    assert.equal(VCS_DEFAULTS.baseRef, 'origin/main');
    assert.equal(VCS_DEFAULTS.headRef, 'HEAD');
  });
});
