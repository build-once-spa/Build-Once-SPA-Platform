import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isLoadTier, LOAD_TIER } from '../enums.ts';

describe('@build-once-spa/contracts/loading enums', () => {
  it('freezes LOAD_TIER and validates values with isLoadTier', () => {
    assert.equal(Object.isFrozen(LOAD_TIER), true);
    assert.equal(isLoadTier(LOAD_TIER.CRITICAL), true);
    assert.equal(isLoadTier('unknown'), false);
  });
});
