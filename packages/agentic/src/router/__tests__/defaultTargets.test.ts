import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COST_CLASS_RANK,
  DEFAULT_AGENT_TARGETS,
  DEFAULT_ROUTING_POLICY,
  normalizeFreedomFloor,
} from '../defaultTargets.ts';

describe('agentic router defaultTargets', () => {
  it('normalizes freedom tiers/numbers and exposes ranked sanctioned targets', () => {
    assert.equal(normalizeFreedomFloor(undefined, 0.5), 0.5);
    assert.equal(normalizeFreedomFloor('F2_OPEN_ROUTED_API'), 0.65);
    assert.equal(normalizeFreedomFloor(1.5), 1);
    assert.equal(normalizeFreedomFloor(-0.5), 0);
    assert.equal(DEFAULT_AGENT_TARGETS.length, 11);
    assert.ok(COST_CLASS_RANK.C0_LOCAL_FREE < COST_CLASS_RANK.C3_PAYG_METERED);
    assert.equal(DEFAULT_ROUTING_POLICY.failoverThresholdPct, 20);
  });
});
