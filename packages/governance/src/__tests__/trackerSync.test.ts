import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_PR_POLICY,
  DEFAULT_TICKET_SYNC_POLICY,
  auditTicketDrift,
  createGitHubTrackerAdapter,
  formatDriftAuditMarkdown,
  syncParentIssue,
  type IssueTrackerAdapter,
} from '../index.ts';

describe('syncParentIssue', () => {
  it('should update progress comment and leave parent open when sibling sub-issues remain open', async () => {
    const calls: string[] = [];
    const adapter: IssueTrackerAdapter = {
      async getPullRequest() {
        throw new Error('unused');
      },
      async getIssueHierarchy(ref) {
        return {
          issue: {
            ref,
            title: 'Child 1',
            state: 'CLOSED',
            url: 'https://example.test/1',
          },
          parent: {
            ref: { owner: 'org', repo: 'epic-repo', number: 6 },
            title: 'Master Epic',
            state: 'OPEN',
            url: 'https://example.test/6',
            subIssues: [
              {
                ref,
                title: 'Child 1',
                state: 'CLOSED',
                url: 'https://example.test/1',
              },
              {
                ref: { owner: 'org', repo: 'other', number: 2 },
                title: 'Child 2',
                state: 'OPEN',
                url: 'https://example.test/2',
              },
            ],
          },
        };
      },
      async updateIssueState(ref, state) {
        calls.push(`state:${ref.repo}#${ref.number}:${state}`);
      },
      async upsertMarkedComment(ref, marker) {
        calls.push(`comment:${ref.repo}#${ref.number}:${marker}`);
      },
      async listRecentMergedPrs() {
        return [];
      },
      async listOpenIssues() {
        return [];
      },
    };

    const result = await syncParentIssue(
      adapter,
      { owner: 'org', repo: 'app', number: 1 },
      DEFAULT_TICKET_SYNC_POLICY,
    );

    assert.equal(result.hasParent, true);
    assert.equal(result.closedCount, 1);
    assert.equal(result.totalCount, 2);
    assert.equal(result.closedParent, false);
    assert.equal(result.updatedComment, true);
    assert.equal(calls.length, 1);
  });

  it('should auto-close parent Epic when 100% of sub-issues are closed', async () => {
    const closedTargets: string[] = [];
    const adapter: IssueTrackerAdapter = {
      async getPullRequest() {
        throw new Error('unused');
      },
      async getIssueHierarchy(ref) {
        return {
          issue: {
            ref,
            title: 'Child 2',
            state: 'CLOSED',
            url: 'https://example.test/2',
          },
          parent: {
            ref: { owner: 'org', repo: 'epic-repo', number: 6 },
            title: 'Master Epic',
            state: 'OPEN',
            url: 'https://example.test/6',
            subIssues: [
              {
                ref: {
                  owner: 'org',
                  repo: 'app',
                  number: 1,
                },
                title: 'Child 1',
                state: 'CLOSED',
                url: '',
              },
              {
                ref,
                title: 'Child 2',
                state: 'CLOSED',
                url: '',
              },
            ],
          },
        };
      },
      async updateIssueState(ref, state) {
        closedTargets.push(`${ref.owner}/${ref.repo}#${ref.number}:${state}`);
      },
      async upsertMarkedComment() {
        // Recorded cleanly.
      },
      async listRecentMergedPrs() {
        return [];
      },
      async listOpenIssues() {
        return [];
      },
    };

    const result = await syncParentIssue(adapter, { owner: 'org', repo: 'app', number: 2 });

    assert.equal(result.closedParent, true);
    assert.deepEqual(closedTargets, ['org/epic-repo#6:closed']);
  });
});

describe('auditTicketDrift', () => {
  it('should detect unlinked merged PRs, stale open tickets, and completed-but-open Epics', async () => {
    const nowMs = Date.parse('2026-12-17T12:00:00Z');
    const adapter: IssueTrackerAdapter = {
      async getPullRequest() {
        throw new Error('unused');
      },
      async getIssueHierarchy() {
        throw new Error('unused');
      },
      async updateIssueState() {
        // noop
      },
      async upsertMarkedComment() {
        // noop
      },
      async listRecentMergedPrs(owner, repo) {
        return [
          {
            ref: { owner, repo, number: 10 },
            title: 'feat(ui): unlinked change',
            body: 'No ticket here',
            author: 'dev1',
            headBranch: 'feat/x',
            labels: [],
            mergedAt: '2026-12-16T12:00:00Z',
            linkedIssueRefs: [],
            url: 'https://example.test/pr/10',
          },
          {
            ref: { owner, repo, number: 11 },
            title: 'chore: exempted change',
            body: 'No ticket',
            author: 'dev1',
            headBranch: 'chore/y',
            labels: ['chore:no-ticket'],
            mergedAt: '2026-12-16T12:00:00Z',
            linkedIssueRefs: [],
            url: 'https://example.test/pr/11',
          },
        ];
      },
      async listOpenIssues(owner, repo) {
        return [
          {
            ref: { owner, repo, number: 20 },
            title: 'Completed Epic left open',
            url: 'https://example.test/issues/20',
            labels: [],
            mergedLinkedPrAt: null,
            subIssueCount: 2,
            closedSubIssueCount: 2,
          },
          {
            ref: { owner, repo, number: 21 },
            title: 'Stale issue after PR merge',
            url: 'https://example.test/issues/21',
            labels: [],
            mergedLinkedPrAt: '2026-12-15T00:00:00Z',
            subIssueCount: 0,
            closedSubIssueCount: 0,
          },
        ];
      },
    };

    const report = await auditTicketDrift(
      adapter,
      ['org/app'],
      DEFAULT_PR_POLICY.ticketPolicy,
      DEFAULT_TICKET_SYNC_POLICY.driftAudit,
      nowMs,
    );

    assert.equal(report.ok, false);
    assert.deepEqual(
      report.anomalies.map((a) => a.kind),
      [
        'UNLINKED_MERGED_PR',
        'UNJUSTIFIED_TICKET_EXEMPTION',
        'OPEN_EPIC_ALL_SUBISSUES_CLOSED',
        'OPEN_ISSUE_WITH_MERGED_PR',
      ],
    );
    const md = formatDriftAuditMarkdown(report);
    assert.match(md, /Ticket Drift Audit \(4 anomalies across 1 repos\)/);
  });

  it('should accept justified exemptions, skip bot actors, and flag repeated ticket exemptions at the threshold', async () => {
    const nowMs = Date.parse('2026-12-17T12:00:00Z');
    const mergedPrs = [
      {
        ref: { owner: 'org', repo: 'app', number: 12 },
        title: 'chore(infra): tracked slice',
        body: 'Refs #55',
        author: 'dev1',
        headBranch: 'chore/infra',
        labels: ['chore:no-ticket'],
        mergedAt: '2026-12-16T12:00:00Z',
        linkedIssueRefs: [],
        url: 'https://example.test/pr/12',
      },
      {
        ref: { owner: 'org', repo: 'app', number: 13 },
        title: 'fix(prod): emergency hotfix',
        body: 'Hotfix justification: urgent production outage mitigation',
        author: 'dev1',
        headBranch: 'fix/hotfix',
        labels: ['hotfix'],
        mergedAt: '2026-12-16T13:00:00Z',
        linkedIssueRefs: [],
        url: 'https://example.test/pr/13',
      },
      {
        ref: { owner: 'org', repo: 'app', number: 14 },
        title: 'chore(deps): bump vite',
        body: 'No ticket',
        author: 'dependabot[bot]',
        headBranch: 'dependabot/npm/vite',
        labels: ['dependencies'],
        mergedAt: '2026-12-16T14:00:00Z',
        linkedIssueRefs: [],
        url: 'https://example.test/pr/14',
      },
    ];
    const adapter: IssueTrackerAdapter = {
      async getPullRequest() {
        throw new Error('unused');
      },
      async getIssueHierarchy() {
        throw new Error('unused');
      },
      async updateIssueState() {
        // noop
      },
      async upsertMarkedComment() {
        // noop
      },
      async listRecentMergedPrs() {
        return mergedPrs;
      },
      async listOpenIssues() {
        return [];
      },
    };

    const report = await auditTicketDrift(
      adapter,
      ['org/app'],
      DEFAULT_PR_POLICY.ticketPolicy,
      DEFAULT_TICKET_SYNC_POLICY.driftAudit,
      nowMs,
    );
    assert.equal(report.ok, false);
    assert.deepEqual(report.anomalies.map((a) => a.kind), ['REPEATED_TICKET_EXEMPTION']);
    assert.match(report.anomalies[0]?.detail ?? '', /threshold 2.*#12, #13/);

    const relaxed = await auditTicketDrift(
      adapter,
      ['org/app'],
      DEFAULT_PR_POLICY.ticketPolicy,
      { ...DEFAULT_TICKET_SYNC_POLICY.driftAudit, repeatExemptionThreshold: 3 },
      nowMs,
    );
    assert.equal(relaxed.ok, true);
  });
});

describe('createGitHubTrackerAdapter', () => {
  it('should call parameterized REST endpoints for PR fetch, hierarchy lookup, and comment upsert', async () => {
    const requests: string[] = [];
    const adapter = createGitHubTrackerAdapter({
      apiBaseUrl: 'https://ghes.example.internal/api/v3',
      token: 'test-token',
      fetchImpl: async (url, init) => {
        requests.push(`${init?.method ?? 'GET'} ${url}`);

        if (url.endsWith('/pulls/5')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                title: 'feat(core): demo',
                body: 'Closes #1',
                html_url: 'https://ghes.example.internal/org/repo/pull/5',
                merged_at: null,
                user: { login: 'bradley' },
                head: { ref: 'feat/demo' },
                labels: [{ name: 'priority:P1' }],
              }),
          };
        }

        if (url.endsWith('/issues/2')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                number: 2,
                title: 'Child',
                state: 'closed',
                html_url: 'https://ghes.example.internal/org/repo/issues/2',
              }),
          };
        }

        if (url.endsWith('/issues/2/parent')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                number: 9,
                title: 'Parent Epic',
                state: 'open',
                html_url: 'https://ghes.example.internal/org/parent/issues/9',
                repository_url: 'https://ghes.example.internal/api/v3/repos/org/parent',
              }),
          };
        }

        if (url.includes('/issues/9/sub_issues')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify([
                {
                  number: 2,
                  title: 'Child',
                  state: 'closed',
                  html_url: 'https://ghes.example.internal/org/repo/issues/2',
                  repository_url: 'https://ghes.example.internal/api/v3/repos/org/repo',
                },
              ]),
          };
        }

        if (url.includes('/issues/9/comments')) {
          return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify([{ id: 77, body: '<!-- marker --> old' }]),
          };
        }

        if (url.includes('/pulls?state=closed')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify([
                {
                  number: 12,
                  title: 'feat(ci): merged',
                  body: 'Closes #1',
                  html_url: 'https://ghes.example.internal/org/repo/pull/12',
                  merged_at: '2026-12-16T10:00:00Z',
                  user: { login: 'bradley' },
                  head: { ref: 'feat/ci' },
                  labels: [],
                },
              ]),
          };
        }

        if (url.includes('/issues?state=open')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify([
                {
                  number: 3,
                  title: 'Open Epic',
                  state: 'open',
                  html_url: 'https://ghes.example.internal/org/repo/issues/3',
                  sub_issues_summary: { total: 2, completed: 1 },
                },
              ]),
          };
        }

        return { ok: true, status: 200, text: async () => '{}' };
      },
    });

    const pr = await adapter.getPullRequest({ owner: 'org', repo: 'repo', number: 5 });
    assert.equal(pr.author, 'bradley');

    const hierarchy = await adapter.getIssueHierarchy({ owner: 'org', repo: 'repo', number: 2 });
    assert.equal(hierarchy.parent?.ref.repo, 'parent');
    assert.equal(hierarchy.parent?.subIssues.length, 1);

    await adapter.updateIssueState({ owner: 'org', repo: 'parent', number: 9 }, 'closed');
    await adapter.upsertMarkedComment(
      { owner: 'org', repo: 'parent', number: 9 },
      '<!-- marker -->',
      '<!-- marker --> updated',
    );
    const mergedPrs = await adapter.listRecentMergedPrs('org', 'repo', '2026-12-10T00:00:00Z');
    assert.equal(mergedPrs.length, 1);

    const openIssues = await adapter.listOpenIssues('org', 'repo');
    assert.equal(openIssues.length, 1);
    assert.equal(openIssues[0]?.subIssueCount, 2);
    assert.ok(requests.some((r) => r.startsWith('PATCH https://ghes.example.internal/api/v3/repos/org/parent/issues/comments/77')));
  });
});
