import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveDefaultHarness, resolveDelegationCostClass, toSubagentMap } from '../delegationHelpers.ts';

describe('delegationHelpers', () => {
  it('resolves default harness, cost class, and subagent maps', () => {
    assert.equal(resolveDefaultHarness(undefined, ['claude']), 'claude');
    assert.equal(resolveDelegationCostClass({ subagentId: 'r', objective: 'o' }, 'C1_HOSTED_FREE'), 'C1');
    assert.equal(toSubagentMap([]).size, 0);
  });
});
