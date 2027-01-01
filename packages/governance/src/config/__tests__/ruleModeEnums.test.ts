import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isRuleMode, isRuleSeverity, RULE_MODE, RULE_SEVERITY } from '../ruleModeEnums.ts';

describe('ruleModeEnums', () => {
  it('freezes RULE_MODE and validates members via isRuleMode', () => {
    assert.equal(Object.isFrozen(RULE_MODE), true);
    for (const value of Object.values(RULE_MODE)) {
      assert.equal(isRuleMode(value), true);
    }
    assert.equal(isRuleMode('invalid'), false);
    assert.equal(isRuleMode(null), false);
    assert.equal(isRuleMode(42), false);
  });

  it('freezes RULE_SEVERITY and validates members via isRuleSeverity', () => {
    assert.equal(Object.isFrozen(RULE_SEVERITY), true);
    for (const value of Object.values(RULE_SEVERITY)) {
      assert.equal(isRuleSeverity(value), true);
    }
    assert.equal(isRuleSeverity('warning'), false);
    assert.equal(isRuleSeverity(undefined), false);
  });
});
