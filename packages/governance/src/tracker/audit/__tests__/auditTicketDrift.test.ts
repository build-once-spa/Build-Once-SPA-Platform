import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { IssueTrackerAdapter } from '#tracker/types/tracker.ts';
import { auditTicketDrift } from '../auditTicketDrift.ts';

describe('auditTicketDrift', () => {
  it('detects unlinked PRs, open Epics with all subissues closed, and stale open issues', async () => {
    const nowMs = Date.parse('2026-12-27T12:00:00Z');
    const adapter: IssueTrackerAdapter = {
      getPullRequest: async () => { throw new Error('unused'); },
      getIssueHierarchy: async () => { throw new Error('unused'); },
      updateIssueState: async () => { },
      upsertMarkedComment: async () => { },
      listRecentMergedPrs: async () => [
        {
          ref: {
            owner: 'a',
            repo: 'b',
            number: 1,
          },
          title: 'Unlinked',
          body: 'no ref',
          author: 'dev',
          headBranch: 'f',
          labels: [],
          mergedAt: '2026-12-27T00:00:00Z',
          linkedIssueRefs: [],
          url: 'u1',
        },
      ],
      listOpenIssues: async () => [
        {
          ref: {
            owner: 'a',
            repo: 'b',
            number: 10,
          },
          title: 'Epic',
          url: 'u10',
          labels: [],
          mergedLinkedPrAt: null,
          subIssueCount: 2,
          closedSubIssueCount: 2,
        },
        {
          ref: {
            owner: 'a',
            repo: 'b',
            number: 11,
          },
          title: 'Partial',
          url: 'u11',
          labels: [],
          mergedLinkedPrAt: '2026-12-25T00:00:00Z',
          subIssueCount: 2,
          closedSubIssueCount: 1,
        },
      ],
    };

    const report = await auditTicketDrift(adapter, ['a/b'], undefined, undefined, nowMs);
    assert.equal(report.ok, false);
    assert.ok(report.anomalies.some((a) => a.kind === 'UNLINKED_MERGED_PR'));
    assert.ok(report.anomalies.some((a) => a.kind === 'OPEN_EPIC_ALL_SUBISSUES_CLOSED'));
    assert.ok(report.anomalies.some((a) => a.kind === 'EPIC_STATUS_MISMATCH'));
    assert.ok(report.anomalies.some((a) => a.kind === 'OPEN_ISSUE_WITH_MERGED_PR'));
  });
});
