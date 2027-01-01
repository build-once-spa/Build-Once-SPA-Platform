import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isWorkloadErrorCode, WORKLOAD_ERROR_CODE } from '../workloadErrorCode.ts';

describe('workloadErrorCode', () => {
  it('exports frozen WORKLOAD_ERROR_CODE enum and 1-line isWorkloadErrorCode guard', () => {
    assert.equal(Object.isFrozen(WORKLOAD_ERROR_CODE), true);
    for (const code of Object.values(WORKLOAD_ERROR_CODE)) {
      assert.equal(isWorkloadErrorCode(code), true);
    }
    assert.equal(isWorkloadErrorCode('UNKNOWN_ERR'), false);
    assert.equal(isWorkloadErrorCode(42), false);
    assert.equal(isWorkloadErrorCode(null), false);
  });
});
