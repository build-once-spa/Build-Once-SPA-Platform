import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isRuleBasis, RULE_BASIS, RULE_BASIS_PRESET_POLICY } from '../ruleBasis.ts';

describe('RULE_BASIS and isRuleBasis', () => {
  it('exposes frozen closed-world basis values and validates them at runtime', () => {
    assert.equal(Object.isFrozen(RULE_BASIS), true);
    assert.equal(RULE_BASIS.INVARIANT, 'invariant');
    assert.equal(RULE_BASIS.ORG_RECOMMENDED, 'org-recommended');
    assert.equal(RULE_BASIS.PERSONAL_PREFERENCE, 'personal-preference');

    assert.equal(isRuleBasis('invariant'), true);
    assert.equal(isRuleBasis('org-recommended'), true);
    assert.equal(isRuleBasis('personal-preference'), true);
    assert.equal(isRuleBasis('unknown'), false);
    assert.equal(isRuleBasis(null), false);
    assert.equal(isRuleBasis(42), false);
  });

  it('maps brownfield, org-recommended, and author-strict to progressive basis tiers', () => {
    assert.deepEqual(RULE_BASIS_PRESET_POLICY.brownfield, ['invariant']);
    assert.deepEqual(RULE_BASIS_PRESET_POLICY['org-recommended'], ['invariant', 'org-recommended']);
    assert.deepEqual(RULE_BASIS_PRESET_POLICY['author-strict'], [
      'invariant',
      'org-recommended',
      'personal-preference',
    ]);
  });
});
