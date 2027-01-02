import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkAssignAtWorkStart, checkBoardMembership, checkMetrics } from '../auditBacklogChecks.ts';
import type { BackfillAction, BacklogAuditFinding } from '../types/audit.ts';

describe('backlog/auditBacklogChecks', () => {
  it('checks board membership, metrics, and Assign-at-Work-Start individually', () => {
    const findings: BacklogAuditFinding[] = [];
    const plan: BackfillAction[] = [];

    checkBoardMembership(
      {
        repo: 'org/a',
        number: 1,
        title: 'T',
        body: 'B',
        projectIds: [],
      },
      ['PVT_1'],
      true,
      findings,
      plan,
    );
    checkMetrics(
      {
        repo: 'org/a',
        number: 1,
        title: 'T',
        body: 'B',
        roi: 6,
        effortPoints: 2,
        priorityScore: 9,
      },
      2,
      true,
      findings,
      plan,
    );
    checkAssignAtWorkStart(
      {
        repo: 'org/a',
        number: 1,
        title: 'T',
        body: 'B',
        state: 'OPEN',
        boardStatus: 'In Progress',
        assignees: [],
      },
      new Set(['in progress']),
      new Set(['backlog']),
      true,
      findings,
      plan,
    );

    assert.deepEqual(
      findings.map((f) => f.code),
      ['MISSING_BOARD_MEMBERSHIP', 'PRIORITY_SCORE_DRIFT', 'ASSIGN_AT_WORK_START_VIOLATION'],
    );
    assert.equal(plan.length, 3);
  });
});
