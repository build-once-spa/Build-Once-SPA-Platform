import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isWorkloadErrorCode, WORKLOAD_ERROR_CODE } from '../workloadErrorCode.ts';
import { WORKLOAD_SPEC_API_VERSION, WORKLOAD_SPEC_JSON_SCHEMA, WorkloadSpecError } from '../workloadSchema.ts';

describe('workloadSchema', () => {
  it('exports score.dev/v1b1 schema and structured WorkloadSpecError', () => {
    assert.equal(WORKLOAD_SPEC_API_VERSION, 'score.dev/v1b1');
    assert.equal(WORKLOAD_SPEC_JSON_SCHEMA.title, 'WorkloadSpec');

    const err = new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'Bad spec');
    assert.equal(err.code, WORKLOAD_ERROR_CODE.INVALID_SCHEMA);
    assert.equal(err.name, 'WorkloadSpecError');
  });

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
