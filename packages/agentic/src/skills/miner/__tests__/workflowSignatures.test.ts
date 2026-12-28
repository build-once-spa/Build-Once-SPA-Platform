import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WORKFLOW_SIGNATURES } from '../workflowSignatures.ts';

describe('skills/miner/workflowSignatures', () => {
  it('defines non-empty vendor-neutral workflow signatures with valid ROI/effort scores', () => {
    assert.ok(WORKFLOW_SIGNATURES.length >= 5);
    const ids = new Set<string>();
    for (const sig of WORKFLOW_SIGNATURES) {
      assert.equal(ids.has(sig.id), false);
      ids.add(sig.id);
      assert.ok(sig.roi > 0);
      assert.ok(sig.effortDays > 0);
      assert.ok(sig.keywords.length > 0);
      assert.ok(sig.targetHome === 'agentic' || sig.targetHome === 'overlay');
    }
  });
});
