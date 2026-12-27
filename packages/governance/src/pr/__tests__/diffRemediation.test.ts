import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDiffSizeRemediation, formatDiffSizeGuidance } from '../diffRemediation.ts';

describe('diffRemediation', () => {
  it('builds ranked remediation options and split-plan hints for diff ceiling findings', () => {
    const rem = buildDiffSizeRemediation('DIFF_SIZE_MAX', 900, 750);
    assert.equal(rem.triggerCode, 'DIFF_SIZE_MAX');
    assert.equal(rem.options.length, 3);
    assert.equal(rem.options[0]?.rank, 1);
    assert.match(rem.splitPlan.mergeQueue, /HANDOFF\.md/);

    const formatted = formatDiffSizeGuidance(rem);
    assert.match(formatted, /Remediation order: 1\)/);
    assert.match(formatted, /Do not merge unrelated test files/);
  });
});
