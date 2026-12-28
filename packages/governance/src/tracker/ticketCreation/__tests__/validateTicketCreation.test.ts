import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateTicketCreation } from '../validateTicketCreation.ts';

const VALID_BODY = `## Summary
Implement feature X cleanly.

## Acceptance Criteria
- Works deterministically.

## Verification
- Unit tests pass.
`;

describe('ticketCreation/validateTicketCreation', () => {
  it('passes when all labels, body sections, board fields, Priority Score, unassigned rule, and project memberships satisfy floor=all', () => {
    const report = validateTicketCreation({
      repo: 'build-once-spa/Build-Once-SPA-Platform',
      title: 'feat(gov): support ticket creation validation',
      body: VALID_BODY,
      labels: ['type:feature', 'priority:p1', 'effort:m', 'track:governance'],
      projectIds: ['PVT_kwHOAPuoJM4BwLXn', 'PVT_kwDOFg34Xs4BwLwu'],
      boardFields: {
        status: 'Backlog',
        priority: 'P1',
        roadmapTrack: 'Governance',
        effort: 'M',
        roi: 9,
        effortPoints: 3,
        priorityScore: 3,
      },
    });

    assert.equal(report.ok, true);
    assert.equal(report.floor, 'all');
    assert.equal(report.computedPriorityScore, 3);
    assert.equal(report.findings.length, 0);
  });

  it('rejects missing labels/sections, drifted Priority Score, assignees at creation, and unmapped repos', () => {
    const report = validateTicketCreation({
      repo: 'unknown/repo',
      title: '',
      body: 'incomplete',
      labels: ['type:bug'],
      assignees: ['alice'],
      boardFields: {
        status: 'In Progress',
        priority: '',
        roadmapTrack: 'Core',
        effort: 'S',
        roi: 10,
        effortPoints: 4,
        priorityScore: 99,
      },
    });

    assert.equal(report.ok, false);
    const codes = new Set(report.findings.map((f) => f.code));
    assert.ok(codes.has('EMPTY_TICKET_TITLE'));
    assert.ok(codes.has('UNASSIGNED_BY_DEFAULT_VIOLATION'));
    assert.ok(codes.has('MISSING_LABEL_PRIORITY'));
    assert.ok(codes.has('MISSING_LABEL_EFFORT'));
    assert.ok(codes.has('MISSING_LABEL_TRACK'));
    assert.ok(codes.has('MISSING_BODY_SECTION'));
    assert.ok(codes.has('UNMAPPED_PROJECT_REPO'));
    assert.ok(codes.has('INVALID_BOARD_STATUS'));
    assert.ok(codes.has('MISSING_BOARD_FIELD'));
    assert.ok(codes.has('PRIORITY_SCORE_MISMATCH'));
  });

  it('respects configurable floors (minimal, standard, off)', () => {
    const offReport = validateTicketCreation(
      { repo: 'unknown/repo', title: '', body: '', labels: [] },
      { floor: 'off' },
    );
    assert.equal(offReport.ok, true);

    const minimalReport = validateTicketCreation(
      { repo: 'unknown/repo', title: 'Quick fix', body: 'Fix typo', labels: ['type:chore', 'priority:p2'] },
      { floor: 'minimal' },
    );
    assert.equal(minimalReport.ok, true);

    const standardReport = validateTicketCreation(
      {
        repo: 'openwebclient/openwebclient',
        title: 'Add player control',
        body: VALID_BODY,
        labels: ['type:feature', 'priority:p1', 'effort:s', 'track:player'],
        projectIds: ['PVT_kwHOAPuoJM4BwLXn', 'PVT_kwDOFg35Hc4BwLwt'],
      },
      { floor: 'standard' },
    );
    assert.equal(standardReport.ok, true);
  });
});
