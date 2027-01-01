import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CANARY_GATE_KINDS,
  isCanaryGateKind,
  validateCanarySteps,
  validateCanaryWeightPair,
} from '../canaryValidation.ts';

describe('canaryValidation', () => {
  it('exposes frozen gate kinds and validates weight pairs', () => {
    assert.equal(Object.isFrozen(CANARY_GATE_KINDS), true);
    assert.equal(isCanaryGateKind('latency-p99'), true);
    assert.equal(isCanaryGateKind('manual-approval'), true);
    assert.equal(isCanaryGateKind('invalid'), false);
    assert.deepEqual(validateCanaryWeightPair(20, 80), { canaryWeight: 20, stableWeight: 80 });
    assert.throws(() => validateCanaryWeightPair(40, 40), { name: 'WorkloadSpecError' });
  });

  it('validates monotonic integer steps in [0, 100]', () => {
    assert.deepEqual(validateCanarySteps([5, 25, 100]), [5, 25, 100]);
    assert.throws(() => validateCanarySteps([]), { name: 'WorkloadSpecError' });
    assert.throws(() => validateCanarySteps([50, 25]), { name: 'WorkloadSpecError' });
    assert.throws(() => validateCanarySteps([10, 101]), { name: 'WorkloadSpecError' });
  });
});
