import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_FREE_AGENT_TARGETS } from '../defaultFreeTargets.ts';

describe('defaultFreeTargets', () => {
  it('exposes C0 and C1 zero-marginal-cost targets', () => {
    assert.ok(DEFAULT_FREE_AGENT_TARGETS.length > 0);
    for (const target of DEFAULT_FREE_AGENT_TARGETS) {
      assert.equal(target.marginalUsdPerMtok, 0);
      assert.ok(target.costClass === 'C0_LOCAL_FREE' || target.costClass === 'C1_HOSTED_FREE');
    }
  });
});
