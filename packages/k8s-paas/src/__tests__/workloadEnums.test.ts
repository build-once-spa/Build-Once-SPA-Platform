import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  WORKLOAD_API_VERSION,
  WORKLOAD_SERVICE_PROTOCOL,
  isWorkloadApiVersion,
  isWorkloadServiceProtocol,
} from '../workloadEnums.ts';

describe('types enums', () => {
  it('exports frozen WORKLOAD_API_VERSION enum and isWorkloadApiVersion guard', () => {
    assert.equal(Object.isFrozen(WORKLOAD_API_VERSION), true);
    for (const value of Object.values(WORKLOAD_API_VERSION)) {
      assert.equal(isWorkloadApiVersion(value), true);
    }
    assert.equal(isWorkloadApiVersion('score.dev/v2'), false);
    assert.equal(isWorkloadApiVersion(null), false);
  });

  it('exports frozen WORKLOAD_SERVICE_PROTOCOL enum and isWorkloadServiceProtocol guard', () => {
    assert.equal(Object.isFrozen(WORKLOAD_SERVICE_PROTOCOL), true);
    for (const value of Object.values(WORKLOAD_SERVICE_PROTOCOL)) {
      assert.equal(isWorkloadServiceProtocol(value), true);
    }
    assert.equal(isWorkloadServiceProtocol('SCTP'), false);
    assert.equal(isWorkloadServiceProtocol(80), false);
  });
});
