import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  RUNTIME_CONFIG_SIGNING_ALGORITHM,
  isRuntimeConfigSigningAlgorithm,
} from '../runtimeConfigEnums.ts';

describe('cdk-spa-preview runtimeConfigEnums', () => {
  it('validates runtime config signing algorithms with a frozen enum', () => {
    assert.equal(Object.isFrozen(RUNTIME_CONFIG_SIGNING_ALGORITHM), true);
    assert.equal(isRuntimeConfigSigningAlgorithm('hmac-sha256'), true);
    assert.equal(isRuntimeConfigSigningAlgorithm('rsa-sha256'), false);
    assert.equal(isRuntimeConfigSigningAlgorithm(123), false);
  });
});
