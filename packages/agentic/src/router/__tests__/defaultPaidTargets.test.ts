import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PAID_AGENT_TARGETS } from '../defaultPaidTargets.ts';

describe('defaultPaidTargets', () => {
  it('exposes C2 subscription and C3 PAYG targets with planner support', () => {
    assert.ok(DEFAULT_PAID_AGENT_TARGETS.length > 0);
    for (const target of DEFAULT_PAID_AGENT_TARGETS) {
      assert.ok(target.costClass === 'C2_SUBSCRIPTION_INCLUDED' || target.costClass === 'C3_PAYG_METERED');
      assert.ok(target.supportedRoles.includes('planner'));
    }
  });
});
