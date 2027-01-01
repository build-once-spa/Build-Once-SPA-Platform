import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SECRET_LEAK_REASON, isSecretLeakReason } from '../secretLeakEnums.ts';

describe('@build-once-spa/deploy-cli secretLeakEnums', () => {
  it('freezes SECRET_LEAK_REASON and validates values with isSecretLeakReason', () => {
    assert.equal(Object.isFrozen(SECRET_LEAK_REASON), true);
    assert.equal(isSecretLeakReason(SECRET_LEAK_REASON.SECRET_KEY_NAME), true);
    assert.equal(isSecretLeakReason(SECRET_LEAK_REASON.SECRET_VALUE_PATTERN), true);
    assert.equal(isSecretLeakReason('other'), false);
  });
});
