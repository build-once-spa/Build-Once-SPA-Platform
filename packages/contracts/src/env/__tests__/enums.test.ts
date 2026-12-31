import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ENV_TIER, isEnvTier } from '../enums.ts';

describe('@build-once-spa/contracts/env enums', () => {
  it('freezes ENV_TIER and validates values with isEnvTier', () => {
    assert.equal(Object.isFrozen(ENV_TIER), true);
    assert.equal(isEnvTier(ENV_TIER.PRODUCTION), true);
    assert.equal(isEnvTier('unknown'), false);
  });
});
