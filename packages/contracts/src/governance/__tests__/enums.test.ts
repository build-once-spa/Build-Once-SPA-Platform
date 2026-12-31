import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INVARIANT_RATCHET_MODE, isInvariantRatchetMode, LINT_MODE } from '../enums.ts';

describe('@build-once-spa/contracts/governance enums', () => {
  it('freezes INVARIANT_RATCHET_MODE and validates values with isInvariantRatchetMode', () => {
    assert.equal(Object.isFrozen(INVARIANT_RATCHET_MODE), true);
    assert.strictEqual(LINT_MODE, INVARIANT_RATCHET_MODE);
    assert.equal(isInvariantRatchetMode(INVARIANT_RATCHET_MODE.WARN), true);
    assert.equal(isInvariantRatchetMode('unknown'), false);
  });
});
