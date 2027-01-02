import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computePriorityScore,
  DEFAULT_PRIORITY_SCORE_POLICY,
  orderByPriorityScore,
  resolvePriorityScorePolicy,
} from '../priorityScorePolicy.ts';

describe('priorityScorePolicy', () => {
  it('normalizes policy defaults, computes rounded ROI/effort scores, and sorts deterministically', () => {
    const policy = resolvePriorityScorePolicy({ decimals: 9, legacyFieldNames: [' Old ', ''] });
    assert.equal(policy.decimals, 6);
    assert.deepEqual(policy.legacyFieldNames, ['Old']);
    assert.equal(DEFAULT_PRIORITY_SCORE_POLICY.mode, 'enforce');

    assert.deepEqual(computePriorityScore(10, 3, 2), { ok: true, score: 3.33 });
    assert.deepEqual(computePriorityScore(undefined, 3), { ok: false, reason: 'missing-roi' });
    assert.deepEqual(computePriorityScore(5, 0), { ok: false, reason: 'invalid-effort' });

    const ordered = orderByPriorityScore([
      {
        repo: 'a/b',
        issueNumber: 2,
        score: 2,
        roi: 4,
        effortDays: 2,
      },
      {
        repo: 'a/b',
        issueNumber: 1,
        score: 5,
        roi: 10,
        effortDays: 2,
      },
    ]);
    assert.equal(ordered[0]?.issueNumber, 1);
  });
});
