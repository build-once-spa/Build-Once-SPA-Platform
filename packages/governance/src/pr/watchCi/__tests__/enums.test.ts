import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PR_MERGEABLE_STATE,
  WATCH_CI_VERDICT,
  isPrMergeableState,
  isWatchCiVerdict,
} from '../enums.ts';

describe('pr/watchCi/enums', () => {
  it('freezes WATCH_CI_VERDICT and validates via isWatchCiVerdict', () => {
    assert.equal(Object.isFrozen(WATCH_CI_VERDICT), true);
    for (const verdict of Object.values(WATCH_CI_VERDICT)) {
      assert.equal(isWatchCiVerdict(verdict), true);
    }
    assert.equal(isWatchCiVerdict('PENDING'), false);
    assert.equal(isWatchCiVerdict(null), false);
  });

  it('freezes PR_MERGEABLE_STATE and validates via isPrMergeableState', () => {
    assert.equal(Object.isFrozen(PR_MERGEABLE_STATE), true);
    for (const state of Object.values(PR_MERGEABLE_STATE)) {
      assert.equal(isPrMergeableState(state), true);
    }
    assert.equal(isPrMergeableState('DIRTY'), false);
    assert.equal(isPrMergeableState(123), false);
  });
});
