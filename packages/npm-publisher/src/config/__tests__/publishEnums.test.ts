import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PUBLISH_ACTION,
  PUBLISH_RESULT_STATUS,
  isPublishAction,
  isPublishResultStatus,
} from '../publishEnums.ts';

describe('publishEnums', () => {
  it('freezes PUBLISH_ACTION and PUBLISH_RESULT_STATUS and validates members', () => {
    assert.equal(Object.isFrozen(PUBLISH_ACTION), true);
    assert.equal(Object.isFrozen(PUBLISH_RESULT_STATUS), true);
    for (const val of Object.values(PUBLISH_ACTION)) {
      assert.equal(isPublishAction(val), true);
    }
    for (const val of Object.values(PUBLISH_RESULT_STATUS)) {
      assert.equal(isPublishResultStatus(val), true);
    }
    assert.equal(isPublishAction('unknown-action'), false);
    assert.equal(isPublishResultStatus('unknown-status'), false);
  });
});
