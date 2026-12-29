import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { reconcileBacklogPriorityScores } from '../reconcilePriority.ts';
import type { BacklogIssueInput } from '../types/audit.ts';

describe('backlog/reconcilePriority', () => {
  it('computes Priority Score = round(ROI / Effort Points, 2), flags drift, and ranks descending', () => {
    const items: readonly BacklogIssueInput[] = [
      {
        repo: 'org/repo-b',
        number: 4,
        title: 'Lower priority',
        body: '## Summary\nLower priority.',
        roi: 4,
        effortPoints: 3,
        priorityScore: 95,
      },
      {
        repo: 'org/repo-a',
        number: 2,
        title: 'Higher priority',
        body: '## Summary\nHigher priority.',
        roi: 9,
        effortPoints: 2,
        priorityScore: 4.5,
      },
      {
        repo: 'org/repo-c',
        number: 7,
        title: 'Missing effort',
        body: '## Summary\nMissing effort.',
        roi: 8,
      },
    ];

    const dryReport = reconcileBacklogPriorityScores(items);
    assert.equal(dryReport.ok, false);
    assert.equal(dryReport.dryRun, true);
    assert.equal(dryReport.changesDetected, 1);
    assert.equal(dryReport.changesApplied, 0);

    const drifted = dryReport.items.find((i) => i.repo === 'org/repo-b');
    assert.equal(drifted?.status, 'drift');
    assert.equal(drifted?.computedPriorityScore, 1.33);
    assert.equal(drifted?.action, 'update');

    const skipped = dryReport.items.find((i) => i.repo === 'org/repo-c');
    assert.equal(skipped?.status, 'missing-inputs');
    assert.equal(skipped?.action, 'skip');

    assert.deepEqual(
      dryReport.orderedRank.map((r) => `${r.repo}#${r.issueNumber}:${r.score}`),
      ['org/repo-a#2:4.5', 'org/repo-b#4:1.33'],
    );

    const applyReport = reconcileBacklogPriorityScores(items, { dryRun: false });
    assert.equal(applyReport.dryRun, false);
    assert.equal(applyReport.changesApplied, 1);
  });
});
