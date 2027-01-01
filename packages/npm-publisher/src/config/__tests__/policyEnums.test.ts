import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CONSUMER_SYNC_MODE,
  PUBLISH_POLICY_ERROR_CODE,
  isConsumerSyncMode,
  isPublishPolicyErrorCode,
} from '../policyEnums.ts';

describe('policyEnums', () => {
  it('freezes CONSUMER_SYNC_MODE and PUBLISH_POLICY_ERROR_CODE and validates members', () => {
    assert.equal(Object.isFrozen(CONSUMER_SYNC_MODE), true);
    assert.equal(Object.isFrozen(PUBLISH_POLICY_ERROR_CODE), true);
    for (const val of Object.values(CONSUMER_SYNC_MODE)) {
      assert.equal(isConsumerSyncMode(val), true);
    }
    for (const val of Object.values(PUBLISH_POLICY_ERROR_CODE)) {
      assert.equal(isPublishPolicyErrorCode(val), true);
    }
    assert.equal(isConsumerSyncMode('invalid'), false);
    assert.equal(isPublishPolicyErrorCode('INVALID'), false);
  });
});
