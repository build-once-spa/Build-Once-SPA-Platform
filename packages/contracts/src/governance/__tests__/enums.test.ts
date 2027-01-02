import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CHECK_STATUS,
  INVARIANT_RATCHET_MODE,
  isCheckStatus,
  isInvariantRatchetMode,
  LINT_MODE,
} from '../enums.ts';

describe('@build-once-spa/contracts/governance enums', () => {
  it('freezes INVARIANT_RATCHET_MODE and validates values with isInvariantRatchetMode', () => {
    assert.equal(Object.isFrozen(INVARIANT_RATCHET_MODE), true);
    assert.strictEqual(LINT_MODE, INVARIANT_RATCHET_MODE);
    assert.equal(isInvariantRatchetMode(INVARIANT_RATCHET_MODE.WARN), true);
    assert.equal(isInvariantRatchetMode('unknown'), false);
  });

  it('freezes CHECK_STATUS and validates values with isCheckStatus', () => {
    assert.equal(Object.isFrozen(CHECK_STATUS), true);
    assert.equal(isCheckStatus(CHECK_STATUS.PASS), true);
    assert.equal(isCheckStatus(CHECK_STATUS.FAIL), true);
    assert.equal(isCheckStatus(CHECK_STATUS.WARN), true);
    assert.equal(isCheckStatus(CHECK_STATUS.SKIP), true);
    assert.equal(isCheckStatus('PENDING'), false);
    assert.equal(isCheckStatus(null), false);
  });
});
