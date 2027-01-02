import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { COST_CLASS, FREEDOM_TIER, isCostClass, isFreedomTier } from '../routerTierEnums.ts';

describe('routerTierEnums', () => {
  it('freezes COST_CLASS and FREEDOM_TIER and validates via guards', () => {
    assert.equal(Object.isFrozen(COST_CLASS), true);
    assert.equal(Object.isFrozen(FREEDOM_TIER), true);
    assert.equal(isCostClass('C0_LOCAL_FREE'), true);
    assert.equal(isCostClass('C9'), false);
    assert.equal(isFreedomTier('F3_SOVEREIGN_LOCAL'), true);
    assert.equal(isFreedomTier('F9'), false);
  });
});
