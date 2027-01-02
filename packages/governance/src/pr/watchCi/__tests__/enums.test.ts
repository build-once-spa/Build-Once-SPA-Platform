import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CI_CHECK_STATE,
  CI_CHECK_STATE_REGISTRY,
  CI_CONCLUSION,
  PR_MERGEABLE_STATE,
  WATCH_CI_VERDICT,
  isCiCheckState,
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

  it('freezes CI_CHECK_STATE, CI_CONCLUSION, and CI_CHECK_STATE_REGISTRY', () => {
    assert.equal(Object.isFrozen(CI_CHECK_STATE), true);
    assert.equal(Object.isFrozen(CI_CONCLUSION), true);
    assert.equal(Object.isFrozen(CI_CHECK_STATE_REGISTRY), true);
    for (const state of Object.values(CI_CHECK_STATE)) {
      assert.equal(isCiCheckState(state), true);
      assert.ok(CI_CHECK_STATE_REGISTRY[state]);
    }
    assert.equal(isCiCheckState('UNKNOWN'), false);
    assert.equal(isCiCheckState(null), false);
  });
});
