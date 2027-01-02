import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WAIVER_VALIDATION_ERROR_REGISTRY, createWaiverValidationError } from '../waiverErrors.ts';

describe('waiverErrors', () => {
  it('freezes WAIVER_VALIDATION_ERROR_REGISTRY and builds coupled WaiverValidationError objects', () => {
    assert.equal(Object.isFrozen(WAIVER_VALIDATION_ERROR_REGISTRY), true);
    for (const [key, descriptor] of Object.entries(WAIVER_VALIDATION_ERROR_REGISTRY)) {
      assert.equal(Object.isFrozen(descriptor), true);
      assert.equal(descriptor.code, key);
    }

    const err = createWaiverValidationError(0, 'INVALID_OWNER', undefined, 'RFC-001');
    assert.equal(err.index, 0);
    assert.equal(err.ruleId, 'RFC-001');
    assert.equal(err.code, 'INVALID_OWNER');
    assert.equal(err.message, WAIVER_VALIDATION_ERROR_REGISTRY.INVALID_OWNER.defaultMessage);
  });
});
