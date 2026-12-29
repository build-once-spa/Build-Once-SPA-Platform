import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { auditBacklog } from '../auditBacklog.ts';
import type { BacklogIssueInput } from '../types/audit.ts';

describe('backlog/auditBacklog', () => {
  it('passes cleanly when board membership, metrics, Priority Score, and Assign-at-Work-Start are valid', () => {
    const items: readonly BacklogIssueInput[] = [
      {
        repo: 'org/repo-a',
        number: 1,
        title: 'feat(agentic): implement backlog skill',
        body: '## Summary\nImplement backlog skill.',
        state: 'OPEN',
        boardStatus: 'In Progress',
        assignees: ['alice'],
        projectIds: ['PVT_MASTER'],
        roi: 9,
        effortPoints: 3,
        priorityScore: 3,
      },
      {
        repo: 'org/repo-b',
        number: 2,
        title: 'chore(docs): update guide',
        body: '## Summary\nUpdate guide.',
        state: 'OPEN',
        boardStatus: 'Backlog',
        assignees: [],
        projectIds: ['PVT_MASTER'],
        roi: 5,
        effortPoints: 2,
        priorityScore: 2.5,
      },
    ];

    const report = auditBacklog(items, {
      policy: { requiredProjectIds: ['PVT_MASTER'] },
    });

    assert.equal(report.ok, true);
    assert.equal(report.dryRun, true);
    assert.equal(report.itemsScanned, 2);
    assert.equal(report.findingCount, 0);
    assert.deepEqual(report.backfillPlan, []);
  });

  it('detects missing board membership, blank ROI/Effort/Priority Score, and Assign-at-Work-Start violations in dry-run', () => {
    const items: readonly BacklogIssueInput[] = [
      {
        repo: 'org/repo-a',
        number: 10,
        title: 'feat(tracker): missing board and score',
        body: '## Summary\nTrack drift.',
        state: 'OPEN',
        boardStatus: 'In Progress',
        assignees: [],
        projectIds: [],
        roi: 7,
        effortPoints: 2,
      },
      {
        repo: 'org/repo-a',
        number: 11,
        title: 'fix(cli): blank metrics and pre-assigned backlog',
        body: '## Summary\nFix CLI.',
        state: 'OPEN',
        boardStatus: 'Backlog',
        assignees: ['bob'],
        projectIds: ['PVT_MASTER'],
      },
    ];

    const report = auditBacklog(items, {
      policy: {
        repoProjectMap: { 'org/repo-a': ['PVT_MASTER'] },
      },
    });

    assert.equal(report.ok, false);
    assert.equal(report.dryRun, true);
    const codes = report.findings.map((f) => f.code);
    assert.ok(codes.includes('MISSING_BOARD_MEMBERSHIP'));
    assert.ok(codes.includes('MISSING_PRIORITY_SCORE'));
    assert.ok(codes.includes('MISSING_ROI'));
    assert.ok(codes.includes('MISSING_EFFORT_POINTS'));
    assert.ok(codes.includes('ASSIGN_AT_WORK_START_VIOLATION'));
    assert.equal(report.backfillPlan.every((a) => a.dryRun === true), true);

    const scoreAction = report.backfillPlan.find((a) => a.number === 10 && a.action === 'set-priority-score');
    assert.equal(scoreAction?.value, 3.5);
  });
});
