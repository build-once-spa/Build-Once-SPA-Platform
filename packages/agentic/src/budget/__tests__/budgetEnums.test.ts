import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CIRCUIT_BREAKER_DECISION } from '../budgetEnums.ts';

describe('budgetEnums', () => {
  it('freezes CIRCUIT_BREAKER_DECISION closed-world values', () => {
    assert.equal(Object.isFrozen(CIRCUIT_BREAKER_DECISION), true);
    assert.deepEqual(Object.values(CIRCUIT_BREAKER_DECISION), ['allow', 'warn', 'block']);
  });
});
