import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WORKLOAD_SPEC_API_VERSION, WORKLOAD_SPEC_JSON_SCHEMA, WorkloadSpecError } from '../workloadSchema.ts';

describe('workloadSchema', () => {
  it('exports score.dev/v1b1 schema and structured WorkloadSpecError', () => {
    assert.equal(WORKLOAD_SPEC_API_VERSION, 'score.dev/v1b1');
    assert.equal(WORKLOAD_SPEC_JSON_SCHEMA.title, 'WorkloadSpec');

    const err = new WorkloadSpecError('INVALID_SCHEMA', 'Bad spec');
    assert.equal(err.code, 'INVALID_SCHEMA');
    assert.equal(err.name, 'WorkloadSpecError');
  });
});
