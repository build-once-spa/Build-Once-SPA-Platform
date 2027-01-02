import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorkloadDiagnostic } from '../types.ts';
import { validatePreview, validateRollout } from '../validateRollout.ts';

describe('validateRollout', () => {
  it('validates rollout and preview blocks', () => {
    const errors: WorkloadDiagnostic[] = [];
    const rollout = validateRollout({
      maxSurge: '25%',
      maxUnavailable: 0,
      canaryWeight: 10,
    }, errors);
    const preview = validatePreview({ ttlSeconds: 3600, robotsNoIndex: true }, errors);

    assert.equal(errors.length, 0);
    assert.equal(rollout?.canaryWeight, 10);
    assert.equal(preview?.robotsNoIndex, true);
  });
});
