import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PARALLEL_TASK_STATUS, isParallelTaskStatus } from '../parallelStatusEnums.ts';

describe('parallelStatusEnums', () => {
  it('exposes frozen closed-world parallel task statuses', () => {
    assert.equal(Object.isFrozen(PARALLEL_TASK_STATUS), true);
    assert.deepEqual(PARALLEL_TASK_STATUS, {
      PASS: 'pass',
      FAIL: 'fail',
      CANCELLED: 'cancelled',
    });
  });

  it('validates runtime values with isParallelTaskStatus', () => {
    assert.equal(isParallelTaskStatus('pass'), true);
    assert.equal(isParallelTaskStatus('fail'), true);
    assert.equal(isParallelTaskStatus('cancelled'), true);
    assert.equal(isParallelTaskStatus('warn'), false);
    assert.equal(isParallelTaskStatus('PASS'), false);
    assert.equal(isParallelTaskStatus(null), false);
    assert.equal(isParallelTaskStatus(42), false);
  });
});
