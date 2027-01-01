import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BENCHMARK_SUITE_IDS, isBenchmarkSuiteId } from '../constants.ts';

describe('benchmark constants', () => {
  it('exposes frozen suite IDs and guard', () => {
    assert.equal(Object.isFrozen(BENCHMARK_SUITE_IDS), true);
    assert.equal(isBenchmarkSuiteId('tool-calling'), true);
    assert.equal(isBenchmarkSuiteId('rfc-advisory-json'), true);
    assert.equal(isBenchmarkSuiteId('nonexistent'), false);
  });
});
