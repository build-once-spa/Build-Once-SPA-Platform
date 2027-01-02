import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  applyDeliveryTransitionToGithub,
  auditTicketDrift,
  computeParentDeliveryRollup,
  createGitHubTrackerAdapter,
  reconcileProjectV2BoardsById,
  reconcileRepositoryTicketsAndBoards,
  syncIssueProjectV2Status,
  syncParentIssue,
  type IssueTrackerAdapter,
} from '../index.ts';

describe('computeParentDeliveryRollup deterministic parent lattice', () => {
  it('should map all 6 child-state combinations accurately (including #49 and #54 scenarios)', () => {
    const untouched = computeParentDeliveryRollup([
      { state: 'OPEN' },
      { state: 'OPEN' },
    ]);
    assert.equal(untouched.deliveryState, undefined);
    assert.equal(untouched.boardColumn, 'Backlog');
    assert.equal(untouched.issueState, 'open');

    const partialProgress = computeParentDeliveryRollup([
      { state: 'CLOSED', deliveryState: 'delivery:live-verified' },
      { state: 'OPEN', deliveryState: 'delivery:in-progress' },
      { state: 'OPEN' },
    ]);
    assert.equal(partialProgress.deliveryState, 'delivery:in-progress');
    assert.equal(partialProgress.boardColumn, 'In Progress');
    assert.equal(partialProgress.issueState, 'open');

    const allMergedPendingProd = computeParentDeliveryRollup([
      { state: 'CLOSED', deliveryState: 'delivery:live-verified' },
      { state: 'OPEN', deliveryState: 'delivery:merged-pending-prod' },
    ]);
    assert.equal(allMergedPendingProd.deliveryState, 'delivery:merged-pending-prod');
    assert.equal(allMergedPendingProd.boardColumn, 'Merged (Pending Prod)');
    assert.equal(allMergedPendingProd.issueState, 'open');

    const allLiveVerified = computeParentDeliveryRollup([
      { state: 'CLOSED', deliveryState: 'delivery:live-verified' },
      { state: 'CLOSED' },
    ]);
    assert.equal(allLiveVerified.deliveryState, 'delivery:live-verified');
    assert.equal(allLiveVerified.boardColumn, 'Live Verified');
    assert.equal(allLiveVerified.issueState, 'closed');

    const remediating = computeParentDeliveryRollup([
      { state: 'CLOSED', deliveryState: 'delivery:live-verified' },
      { state: 'OPEN', deliveryState: 'delivery:remediating' },
    ]);
    assert.equal(remediating.deliveryState, 'delivery:remediating');
    assert.equal(remediating.boardColumn, 'Remediating');

    const failed = computeParentDeliveryRollup([
      { state: 'CLOSED', deliveryState: 'delivery:live-verified' },
      { state: 'OPEN', deliveryState: 'delivery:verification-failed' },
      { state: 'OPEN', deliveryState: 'delivery:remediating' },
    ]);
    assert.equal(failed.deliveryState, 'delivery:verification-failed');
    assert.equal(failed.boardColumn, 'Verification Failed');
    assert.equal(failed.issueState, 'open');
  });
});

describe('syncIssueProjectV2Status multi-token fallback and no-op guard', () => {
  it('should fall back to fallbackToken on scope error and skip already-synced columns', async () => {
    const mutations: string[] = [];
    const fetchImpl = async (
      _url: string,
      init?: { readonly body?: string; readonly headers?: Record<string, string> },
    ): Promise<{ ok: boolean; status: number; text(): Promise<string> }> => {
      const auth = init?.headers?.['Authorization'] ?? '';
      const payload = JSON.parse(init?.body ?? '{}') as { query?: string; variables?: { projectId?: string } };

      if (payload.query?.includes('updateProjectV2ItemFieldValue')) {
        mutations.push(`${auth}:${payload.variables?.projectId}`);
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: 'i1' } } } }),
        };
      }

      if (auth === 'Bearer app-tok') {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ errors: [{ type: 'INSUFFICIENT_SCOPES', message: 'Missing project scope' }] }),
        };
      }

      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          data: {
            repository: {
              issue: {
                projectItems: {
                  nodes: [
                    {
                      id: 'item-1',
                      statusValue: { optionId: 'opt-backlog' },
                      project: { id: 'proj-org', field: { id: 'f1', options: [{ id: 'opt-ip', name: 'In Progress' }] } },
                    },
                    {
                      id: 'item-2',
                      statusValue: { optionId: 'opt-ip-2' },
                      project: { id: 'proj-master', field: { id: 'f2', options: [{ id: 'opt-ip-2', name: 'In Progress' }] } },
                    },
                  ],
                },
              },
            },
          },
        }),
      };
    };

    const res = await syncIssueProjectV2Status({
      owner: 'openwebclient',
      repo: 'openwebclient',
      issueNumber: 54,
      nextState: 'delivery:in-progress',
      token: 'app-tok',
      fallbackToken: 'pat-tok',
      fetchImpl,
    });

    assert.equal(res.syncedProjects, 2);
    assert.deepEqual(mutations, ['Bearer pat-tok:proj-org']);
  });
});

describe('direct Epic lookup, parent cascade on ticket-delivery, and drift detection', () => {
  it('should resolve sub-issues directly when sync-parent-issue targets an Epic and cascade from ticket-delivery', async () => {
    const addedLabels: string[] = [];
    const fetchImpl = async (
      url: string,
      init?: { readonly method?: string; readonly body?: string },
    ): Promise<{ ok: boolean; status: number; text(): Promise<string> }> => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/issues/54/parent')) return {
        ok: false,
        status: 404,
        text: async () => '',
      };
      if (url.endsWith('/issues/64/parent') || url.endsWith('/issues/65/parent')) {
        return {
          ok: true, status: 200,
          text: async () => JSON.stringify({
            number: 54,
            title: 'Epic 54',
            state: 'open',
            html_url: 'https://example/54',
            labels: [{ name: 'type:epic' }],
          }),
        };
      }
      if (url.endsWith('/issues/54/sub_issues?per_page=100')) {
        return {
          ok: true, status: 200,
          text: async () => JSON.stringify([
            {
              number: 64,
              title: 'Child 64',
              state: 'open',
              html_url: 'https://example/64',
              labels: [{ name: 'delivery:in-progress' }],
            },
            {
              number: 65,
              title: 'Child 65',
              state: 'open',
              html_url: 'https://example/65',
              labels: [{ name: 'delivery:in-progress' }],
            },
            {
              number: 66,
              title: 'Child 66',
              state: 'open',
              html_url: 'https://example/66',
              labels: [],
            },
          ]),
        };
      }
      if (url.endsWith('/issues/54') && method === 'GET') {
        return {
          ok: true, status: 200,
          text: async () => JSON.stringify({
            number: 54,
            title: 'Epic 54',
            state: 'open',
            html_url: 'https://example/54',
            labels: [{ name: 'type:epic' }],
            sub_issues_summary: { total: 3, completed: 0 },
          }),
        };
      }
      if ((url.endsWith('/issues/64') || url.endsWith('/issues/65')) && method === 'GET') {
        const num = url.endsWith('/64') ? 64 : 65;
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({
            number: num,
            title: `Child ${num}`,
            state: 'open',
            html_url: `https://example/${num}`,
            labels: [],
          }),
        };
      }
      if (url.includes('/labels') && method === 'POST') {
        const body = JSON.parse(init?.body ?? '{}') as { labels?: string[]; name?: string };
        if (body.labels) addedLabels.push(`${url}:${body.labels.join(',')}`);
        return { ok: true, status: 201, text: async () => '{}' };
      }
      if (url.includes('/comments') && method === 'GET') return {
        ok: true,
        status: 200,
        text: async () => '[]',
      };
      if (url.includes('/comments') && method === 'POST') return {
        ok: true,
        status: 201,
        text: async () => '{}',
      };
      if (url.endsWith('/graphql')) return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ data: { repository: { issue: { projectItems: { nodes: [] } } } } }),
      };
      return { ok: true, status: 200, text: async () => '{}' };
    };

    const adapter = createGitHubTrackerAdapter({ token: 'tok', fetchImpl });
    const directRes = await syncParentIssue(adapter, {
      owner: 'openwebclient',
      repo: 'openwebclient',
      number: 54,
    }, undefined, false, { token: 'tok', fetchImpl });
    assert.equal(directRes.hasParent, true);
    assert.equal(directRes.parentDeliveryState, 'delivery:in-progress');
    assert.equal(directRes.boardColumn, 'In Progress');

    const deliveryRes = await applyDeliveryTransitionToGithub({
      owner: 'openwebclient',
      repo: 'openwebclient',
      event: 'pr-opened',
      issues: [64, 65],
      token: 'tok',
      fetchImpl,
    });
    assert.equal(deliveryRes.parentRollups?.length, 1);
    assert.equal(deliveryRes.parentRollups?.[0]?.parentRef, 'openwebclient/openwebclient#54');
    assert.equal(deliveryRes.parentRollups?.[0]?.parentDeliveryState, 'delivery:in-progress');
    assert.ok(addedLabels.some((entry) => entry.includes('/issues/54/labels:delivery:in-progress')));
  });

  it('should detect EPIC_STATUS_MISMATCH in auditTicketDrift and reconcile repos via boardReconciler', async () => {
    const mockAdapter: IssueTrackerAdapter = {
      async getPullRequest() { throw new Error('unused'); },
      async getIssueHierarchy() { throw new Error('unused'); },
      async updateIssueState() { },
      async upsertMarkedComment() { },
      async listRecentMergedPrs() { return []; },
      async listOpenIssues() {
        return [{
          ref: { owner: 'openwebclient', repo: 'openwebclient', number: 54 },
          title: 'Epic 54', url: 'https://example/54', labels: ['type:epic'],
          mergedLinkedPrAt: null, subIssueCount: 16, closedSubIssueCount: 6,
        }];
      },
    };
    const drift = await auditTicketDrift(mockAdapter, ['openwebclient/openwebclient']);
    assert.equal(drift.ok, false);
    assert.equal(drift.anomalies[0]?.kind, 'EPIC_STATUS_MISMATCH');

    const dryReport = await reconcileRepositoryTicketsAndBoards({
      repos: ['openwebclient/openwebclient'],
      reconcileBoards: true,
      dryRun: true,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        text: async () => JSON.stringify([{
          number: 70,
          state: 'open',
          labels: [],
          sub_issues_summary: { total: 0 },
        }]),
      }),
    });
    assert.equal(dryReport.ok, true);
    assert.equal(dryReport.leafItemsReconciled, 1);
  });

  it('should reconcile cross-owner personal Master ProjectV2 cards directly by projectId and skip matching cards', async () => {
    const updated: string[] = [];
    const fetchImpl = async (
      _url: string,
      init?: { readonly body?: string },
    ): Promise<{ ok: boolean; status: number; text(): Promise<string> }> => {
      const payload = JSON.parse(init?.body ?? '{}') as { query?: string; variables?: { itemId?: string; optionId?: string } };
      if (payload.query?.includes('updateProjectV2ItemFieldValue')) {
        updated.push(`${payload.variables?.itemId}->${payload.variables?.optionId}`);
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: payload.variables?.itemId } } } }),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          data: {
            node: {
              id: 'PVT_master',
              field: {
                id: 'field-status',
                options: [
                  { id: 'opt-backlog', name: 'Backlog' },
                  { id: 'opt-ip', name: 'In Progress' },
                  { id: 'opt-lv', name: 'Live Verified' },
                ],
              },
              items: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: [
                  {
                    id: 'card-49',
                    statusValue: null,
                    content: {
                      number: 49,
                      state: 'CLOSED',
                      repository: { nameWithOwner: 'build-once-spa/Build-Once-SPA-Platform' },
                      labels: { nodes: [{ name: 'delivery:live-verified' }] },
                    },
                  },
                  {
                    id: 'card-54',
                    statusValue: { optionId: 'opt-backlog' },
                    content: {
                      number: 54,
                      state: 'OPEN',
                      repository: { nameWithOwner: 'openwebclient/openwebclient' },
                      labels: { nodes: [{ name: 'delivery:in-progress' }] },
                    },
                  },
                  {
                    id: 'card-35',
                    statusValue: { optionId: 'opt-ip' },
                    content: {
                      number: 35,
                      state: 'OPEN',
                      repository: { nameWithOwner: 'bbcawodu/engineering-rfcs' },
                      labels: { nodes: [{ name: 'delivery:in-progress' }] },
                    },
                  },
                ],
              },
            },
          },
        }),
      };
    };

    const res = await reconcileProjectV2BoardsById({
      projectIds: ['PVT_master'],
      fallbackToken: 'pat-tok',
      fetchImpl,
    });

    assert.equal(res.boardsScanned, 1);
    assert.equal(res.itemsScanned, 3);
    assert.equal(res.itemsUpdated, 2);
    assert.deepEqual(updated, ['card-49->opt-lv', 'card-54->opt-ip']);
  });
});
