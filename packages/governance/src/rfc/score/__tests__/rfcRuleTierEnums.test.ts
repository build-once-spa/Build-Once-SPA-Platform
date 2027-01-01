import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isRfcRuleTier, RFC_RULE_TIER } from '../rfcRuleTierEnums.ts';

describe('RFC_RULE_TIER', () => {
  it('freezes MUST/SHOULD/MAY tiers and validates via isRfcRuleTier', () => {
    assert.equal(Object.isFrozen(RFC_RULE_TIER), true);
    assert.equal(isRfcRuleTier(RFC_RULE_TIER.MUST), true);
    assert.equal(isRfcRuleTier(RFC_RULE_TIER.SHOULD), true);
    assert.equal(isRfcRuleTier(RFC_RULE_TIER.MAY), true);
    assert.equal(isRfcRuleTier('must'), false);
    assert.equal(isRfcRuleTier('REQUIRED'), false);
    assert.equal(isRfcRuleTier(null), false);
  });
});
