import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HOOK_FINDING_SEVERITY, isHookFindingSeverity } from '../hookEnums.ts';

describe('hookEnums', () => {
  it('freezes HOOK_FINDING_SEVERITY and validates via type guard', () => {
    assert.equal(Object.isFrozen(HOOK_FINDING_SEVERITY), true);
    assert.equal(isHookFindingSeverity('info'), true);
    assert.equal(isHookFindingSeverity('warn'), true);
    assert.equal(isHookFindingSeverity('error'), true);
    assert.equal(isHookFindingSeverity('critical'), false);
    assert.equal(isHookFindingSeverity(null), false);
  });
});
