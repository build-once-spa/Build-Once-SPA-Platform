import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveAgentTarget } from '../resolveAgentTarget.ts';

describe('agentic router resolveAgentTarget', () => {
  it('routes public mechanical turns to C1/C0 offload and restricted-local to local sovereign target', () => {
    const mech = resolveAgentTarget({ roleTier: 'mechanical', dataClassification: 'public-oss' });
    assert.equal(mech.ok, true);
    assert.ok(mech.selected?.costClass === 'C1_HOSTED_FREE' || mech.selected?.costClass === 'C0_LOCAL_FREE');

    const local = resolveAgentTarget({ roleTier: 'executor', dataClassification: 'restricted-local' });
    assert.equal(local.ok, true);
    assert.equal(local.selected?.id, 'ollama-local-coder');

    const impossible = resolveAgentTarget({ roleTier: 'planner', dataClassification: 'restricted-local' });
    assert.equal(impossible.ok, false);
    assert.equal(impossible.selected, null);
  });
});
