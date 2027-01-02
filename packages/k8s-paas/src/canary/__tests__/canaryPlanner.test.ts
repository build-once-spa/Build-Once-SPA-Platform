import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCiSmokeWorkloadSpec } from '#k8s-paas/ci/fixtureEmitter';
import { DEFAULT_CANARY_WEIGHT_STEPS, planCanaryWeightShift } from '../canaryPlanner.ts';
import {
  CANARY_GATE_KIND,
  isCanaryGateKind,
  validateCanarySteps,
  validateCanaryWeightPair,
} from '../canaryValidation.ts';

describe('canaryPlanner', () => {
  it('validates canary gate kinds and weight pairs summing to 100', () => {
    assert.equal(Object.isFrozen(CANARY_GATE_KIND), true);
    for (const kind of Object.values(CANARY_GATE_KIND)) {
      assert.equal(isCanaryGateKind(kind), true);
    }
    assert.equal(isCanaryGateKind('unknown'), false);

    assert.deepEqual(validateCanaryWeightPair(10, 90), { canaryWeight: 10, stableWeight: 90 });
    assert.throws(() => validateCanaryWeightPair(25, 80), { name: 'WorkloadSpecError' });
    assert.throws(() => validateCanaryWeightPair(-5, 105), { name: 'WorkloadSpecError' });
    assert.throws(() => validateCanaryWeightPair(10.5, 89.5), { name: 'WorkloadSpecError' });
  });

  it('generates deterministic 10/90 -> 50/50 -> 100/0 HTTPRoute weight-shift steps', () => {
    const spec = createCiSmokeWorkloadSpec({ workloadName: 'edge-web', namespace: 'prod-web' });
    const planA = planCanaryWeightShift(spec, {
      compileOptions: { channel: 'prod', environment: 'prod' },
    });
    const planB = planCanaryWeightShift(spec, {
      compileOptions: { channel: 'prod', environment: 'prod' },
    });

    assert.equal(planA.totalSteps, DEFAULT_CANARY_WEIGHT_STEPS.length);
    assert.deepEqual(
      planA.steps.map((s) => [s.canaryWeight, s.stableWeight]),
      [
        [10, 90],
        [50, 50],
        [100, 0],
      ],
    );

    for (const step of planA.steps) {
      const sum = step.backendRefs.reduce((acc, ref) => acc + ref.weight, 0);
      assert.equal(sum, 100);
      assert.equal(step.httpRoute.apiVersion, 'gateway.networking.k8s.io/v1');
      assert.equal(step.httpRoute.kind, 'HTTPRoute');
      assert.ok(step.checkpoints.length >= 1);
      assert.ok(step.yaml.includes('HTTPRoute'));
    }

    assert.deepEqual(planA, planB);
  });

  it('rejects non-monotonic or out-of-range canary steps and missing route', () => {
    assert.throws(() => validateCanarySteps([]), { name: 'WorkloadSpecError' });
    assert.throws(() => validateCanarySteps([10, 50, 30]), { name: 'WorkloadSpecError' });
    assert.throws(() => validateCanarySteps([10, 110]), { name: 'WorkloadSpecError' });

    const specWithoutRoute = createCiSmokeWorkloadSpec();
    const { route: _removed, ...withoutRoute } = specWithoutRoute;
    assert.throws(() => planCanaryWeightShift(withoutRoute), { name: 'WorkloadSpecError' });
  });
});
