import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  DEFAULT_GOVERNANCE_CONFIG,
  createGitHubAppTokenProvider,
  dispatchGovernanceCli,
  mergeGovernanceConfig,
  planDeliveryParity,
  reconcileDeliveryParity,
  resolveProjectBoardTokens,
  resolveBoardSyncPolicy,
  type TrackerFetchLike,
} from '../index.ts';

interface FakeIssue {
  number: number;
  state: 'open' | 'closed';
  labels: string[];
  closedByMergedPr?: boolean;
}
interface FakeItem {
  id: string;
  issue: FakeIssue;
  optionId: string;
}
interface FakeApi {
  issues: Map<number, FakeIssue>;
  items: FakeItem[];
  restCalls: string[];
  statusMutations: string[];
  comments: Array<{ issue: number; body: string }>;
  fetchImpl: TrackerFetchLike;
}

const OPTIONS = [
  { id: 'opt-backlog', name: 'Backlog' },
  { id: 'opt-ip', name: 'In Progress' },
  { id: 'opt-lv', name: 'Live Verified' },
  { id: 'opt-mp', name: 'Merged (Pending Prod)' },
];
const optionName = (id: string) => OPTIONS.find((o) => o.id === id)?.name ?? id;

function createFakeApi(): FakeApi {
  const issues = new Map<number, FakeIssue>([
    [1, { number: 1, state: 'closed', labels: [] }],
    [2, { number: 2, state: 'open', labels: ['delivery:live-verified'] }],
    [3, { number: 3, state: 'open', labels: ['delivery:in-progress'] }],
    [4, { number: 4, state: 'closed', labels: ['delivery:merged-pending-prod'] }],
    [5, { number: 5, state: 'open', labels: [] }],
  ]);
  const items: FakeItem[] = [
    { id: 'I1', issue: issues.get(1)!, optionId: 'opt-backlog' },
    { id: 'I2', issue: issues.get(2)!, optionId: 'opt-ip' },
    { id: 'I3', issue: issues.get(3)!, optionId: 'opt-backlog' },
    { id: 'I4', issue: issues.get(4)!, optionId: 'opt-ip' },
    { id: 'I5', issue: issues.get(5)!, optionId: 'opt-backlog' },
  ];
  const restCalls: string[] = [];
  const statusMutations: string[] = [];
  const comments: Array<{ issue: number; body: string }> = [];

  const fetchImpl: TrackerFetchLike = async (url, init) => {
    const method = init?.method ?? 'GET';
    if (url.endsWith('/graphql')) {
      const body = JSON.parse(init?.body ?? '{}') as { query: string; variables: Record<string, string> };
      if (body.query.includes('updateProjectV2ItemFieldValue')) {
        const item = items.find((i) => i.id === body.variables['itemId']);
        if (item) {
          item.optionId = body.variables['optionId']!;
          statusMutations.push(`${item.id}->${optionName(item.optionId)}`);
        }
        return {
          ok: true,
          status: 200,
          async text() { return JSON.stringify({ data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: item?.id ?? 'x' } } } }); },
        };
      }
      return {
        ok: true, status: 200,
        async text() {
          return JSON.stringify({
            data: {
              node: {
                id: 'PVT_test',
                field: { id: 'f-status', options: OPTIONS },
                items: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: items.map((i) => ({
                    id: i.id,
                    statusValue: { optionId: i.optionId, name: optionName(i.optionId) },
                    content: {
                      number: i.issue.number, state: i.issue.state, title: `Issue ${i.issue.number}`,
                      repository: { nameWithOwner: 'acme/demo' },
                      labels: { nodes: i.issue.labels.map((name) => ({ name })) },
                      closedByPullRequestsReferences: { nodes: i.issue.closedByMergedPr ? [{ merged: true }] : [] },
                    },
                  })),
                },
              },
            },
          });
        },
      };
    }

    restCalls.push(`${method} ${url}`);
    const body = init?.body ? JSON.parse(init.body) as { labels?: string[]; state?: 'open' | 'closed'; body?: string } : {};
    const commentMatch = /\/issues\/(\d+)\/comments$/.exec(url);
    if (commentMatch && method === 'POST' && body.body !== undefined) {
      comments.push({ issue: Number(commentMatch[1]), body: body.body });
      return { ok: true, status: 201, async text() { return '{}'; } };
    }
    const labelDeleteMatch = /\/issues\/(\d+)\/labels\/([^/]+)$/.exec(url);
    if (labelDeleteMatch && method === 'DELETE') {
      const issue = issues.get(Number(labelDeleteMatch[1]));
      const label = decodeURIComponent(labelDeleteMatch[2] ?? '');
      if (issue) issue.labels = issue.labels.filter((name) => name !== label);
      return { ok: true, status: 200, async text() { return '{}'; } };
    }
    const issueMatch = /\/issues\/(\d+)(?:\/labels)?$/.exec(url);
    const issue = issueMatch ? issues.get(Number(issueMatch[1])) : undefined;
    if (url.endsWith('/repos/acme/demo/labels') && method === 'POST') return {
      ok: true,
      status: 201,
      async text() { return '{}'; },
    };
    if (issue && url.includes('/issues/') && url.endsWith('/labels') && method === 'POST') {
      issue.labels.push(...(body.labels ?? []));
      return { ok: true, status: 200, async text() { return '{}'; } };
    }
    if (issue && method === 'PATCH' && body.state) {
      issue.state = body.state;
      return { ok: true, status: 200, async text() { return '{}'; } };
    }
    return { ok: true, status: 200, async text() { return '{}'; } };
  };

  return {
    issues,
    items,
    restCalls,
    statusMutations,
    comments,
    fetchImpl,
  };
}

describe('cross-repo closed ticket delivery parity regression (#183/#186 shape)', () => {
  it('should plan label/board repair without reopening when a closed issue is referenced by a merged PR', () => {
    const policy = resolveBoardSyncPolicy();
    const plan = planDeliveryParity(
      { state: 'CLOSED', labels: ['delivery:in-progress'], closedByMergedPr: true },
      policy,
    );
    assert.equal(plan.targetIssueState, 'closed');
    assert.equal(plan.issueStateDrift, false);
    assert.equal(plan.canonicalState, 'delivery:live-verified');
    assert.equal(plan.labelToAdd, 'delivery:live-verified');
    assert.deepEqual(plan.labelsToRemove, ['delivery:in-progress']);
    assert.equal(plan.targetColumn, 'Live Verified');
  });

  it('should keep a closed cross-repo ticket closed, replace stale delivery label, and sync board status in apply mode', async () => {
    const api = createFakeApi();
    const policy = resolveBoardSyncPolicy({ projectIds: ['PVT_test'] });
    const closedIssue: FakeIssue = {
      number: 7,
      state: 'closed',
      labels: ['delivery:in-progress'],
      closedByMergedPr: true,
    };
    api.issues.set(7, closedIssue);
    api.items.push({ id: 'I7', issue: closedIssue, optionId: 'opt-ip' });

    const dry = await reconcileDeliveryParity({
      projectIds: ['PVT_test'],
      policy,
      dryRun: true,
      fetchImpl: api.fetchImpl,
    });
    const issue7Drift = dry.drift.filter((row) => row.issueNumber === 7).map((row) => row.kind).sort();
    assert.deepEqual(issue7Drift, ['board-status', 'label', 'label-remove']);
    assert.equal(api.restCalls.length, 0);

    const applied = await reconcileDeliveryParity({
      projectIds: ['PVT_test'],
      policy,
      fetchImpl: api.fetchImpl,
    });
    assert.equal(api.issues.get(7)?.state, 'closed');
    assert.deepEqual(api.issues.get(7)?.labels, ['delivery:live-verified']);
    assert.equal(api.items.find((item) => item.id === 'I7')?.optionId, 'opt-lv');
    assert.equal(applied.labelsRemoved, 1);
    assert.equal(api.comments.some((comment) => comment.issue === 7), false);

    // Scheduled apply-mode reconcile on the next run must remain idempotent and keep the issue closed.
    const nextRun = await reconcileDeliveryParity({
      projectIds: ['PVT_test'],
      policy,
      fetchImpl: api.fetchImpl,
    });
    assert.equal(api.issues.get(7)?.state, 'closed');
    assert.equal(nextRun.drift.some((row) => row.issueNumber === 7 && row.kind === 'issue-state'), false);
  });

  it('should reopen a closed active-label issue with no merged PR reference and leave an explanatory comment', async () => {
    const api = createFakeApi();
    const policy = resolveBoardSyncPolicy({ projectIds: ['PVT_test'] });
    const issue: FakeIssue = { number: 8, state: 'closed', labels: ['delivery:in-progress'] };
    api.issues.set(8, issue);
    api.items.push({ id: 'I8', issue, optionId: 'opt-backlog' });

    await reconcileDeliveryParity({ projectIds: ['PVT_test'], policy, fetchImpl: api.fetchImpl });
    assert.equal(api.issues.get(8)?.state, 'open');
    const comment = api.comments.find((entry) => entry.issue === 8);
    assert.ok(comment);
    assert.match(comment.body, /no merged closing pull request reference/i);
    assert.match(comment.body, /delivery:in-progress/);
  });

  it('should query closedByPullRequestsReferences in the board parity GraphQL scan', async () => {
    const { PARITY_QUERY } = await import('../tracker/board/deliveryParityGraphql.ts');
    assert.match(PARITY_QUERY, /closedByPullRequestsReferences\(first:10\)\{nodes\{merged\}\}/);
  });
});

describe('delivery label ↔ issue-state ↔ board-status parity policy', () => {
  it('should resolve configurable policy defaults, legacy projectId compatibility, and deep-merged mappings', () => {
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      ticketSync: {
        projectBoard: {
          projectId: 'PVT_legacy',
          projectIds: ['PVT_org', 'PVT_legacy'],
          ownerLogins: ['acme'],
          statusMapping: { 'delivery:in-progress': 'Doing' },
          backlogStatus: 'Icebox',
          parityMode: 'warn',
        },
      },
    });
    const policy = resolveBoardSyncPolicy(merged.ticketSync.projectBoard);

    assert.deepEqual(policy.projectIds, ['PVT_org', 'PVT_legacy']);
    assert.deepEqual(policy.ownerLogins, ['acme']);
    assert.equal(policy.statusMapping['delivery:in-progress'], 'Doing');
    assert.equal(policy.statusMapping['delivery:live-verified'], 'Live Verified');
    assert.equal(policy.backlogStatus, 'Icebox');
    assert.equal(policy.normalizeLegacyClosedIssues, true);
    assert.equal(policy.enforceIssueState, true);
    assert.equal(policy.parityMode, 'warn');
  });

  it('should plan canonical actions for backlog, active, terminal, legacy-closed, conflicting, and issue-state drift', () => {
    const policy = resolveBoardSyncPolicy();
    assert.equal(planDeliveryParity({ state: 'OPEN', labels: [] }, policy).targetColumn, 'Backlog');
    assert.equal(planDeliveryParity({ state: 'OPEN', labels: ['delivery:in-progress'] }, policy).targetColumn, 'In Progress');
    assert.equal(planDeliveryParity({ state: 'OPEN', labels: ['delivery:live-verified'] }, policy).issueStateDrift, true);

    const legacy = planDeliveryParity({ state: 'CLOSED', labels: [] }, policy);
    assert.equal(legacy.labelToAdd, 'delivery:live-verified');
    assert.equal(legacy.issueStateDrift, false);
    assert.equal(legacy.targetColumn, 'Live Verified');

    const premature = planDeliveryParity({ state: 'CLOSED', labels: ['delivery:merged-pending-prod'] }, policy);
    assert.equal(premature.targetIssueState, 'open');
    assert.equal(premature.issueStateDrift, true);
    assert.equal(premature.targetColumn, 'Merged (Pending Prod)');

    const ambiguous = planDeliveryParity({ state: 'OPEN', labels: ['delivery:in-progress', 'delivery:live-verified'] }, policy);
    assert.equal(ambiguous.ambiguous, true);

    const disabledRule = resolveBoardSyncPolicy({ normalizeLegacyClosedIssues: false, enforceIssueState: false });
    assert.equal(planDeliveryParity({ state: 'CLOSED', labels: [] }, disabledRule).labelToAdd, undefined);
  });

  it('should dry-run report drift without mutations, apply idempotently, and fail-safe on multiple delivery labels', async () => {
    const api = createFakeApi();
    const policy = resolveBoardSyncPolicy({ projectIds: ['PVT_test'] });

    const dry = await reconcileDeliveryParity({
      projectIds: ['PVT_test'],
      policy,
      dryRun: true,
      fetchImpl: api.fetchImpl,
    });
    assert.equal(dry.ok, false);
    assert.equal(dry.changesDetected, 7);
    assert.equal(dry.changesApplied, 0);
    assert.equal(api.restCalls.length, 0);
    assert.equal(api.statusMutations.length, 0);
    assert.deepEqual(
      dry.drift.map((d) => `${d.kind}:${d.issueNumber}:${d.expected}`).sort(),
      [
        'board-status:1:Live Verified',
        'board-status:2:Live Verified',
        'board-status:3:In Progress',
        'board-status:4:Merged (Pending Prod)',
        'issue-state:2:closed',
        'issue-state:4:open',
        'label:1:delivery:live-verified',
      ].sort(),
    );

    const applied = await reconcileDeliveryParity({
      projectIds: ['PVT_test'],
      policy,
      fetchImpl: api.fetchImpl,
    });
    assert.equal(applied.ok, true);
    assert.equal(applied.labelsAdded, 1);
    assert.equal(applied.issuesClosed, 1);
    assert.equal(applied.issuesReopened, 1);
    assert.equal(applied.boardItemsUpdated, 4);
    assert.equal(api.issues.get(1)?.labels.includes('delivery:live-verified'), true);
    assert.equal(api.issues.get(2)?.state, 'closed');
    assert.equal(api.issues.get(4)?.state, 'open');

    const repeat = await reconcileDeliveryParity({
      projectIds: ['PVT_test'],
      policy,
      fetchImpl: api.fetchImpl,
    });
    assert.equal(repeat.ok, true);
    assert.equal(repeat.changesDetected, 0);
    assert.equal(repeat.changesApplied, 0);

    api.issues.set(6, {
      number: 6,
      state: 'open',
      labels: ['delivery:in-progress', 'delivery:live-verified'],
    });
    api.items.push({ id: 'I6', issue: api.issues.get(6)!, optionId: 'opt-ip' });
    const conflict = await reconcileDeliveryParity({
      projectIds: ['PVT_test'],
      policy,
      fetchImpl: api.fetchImpl,
    });
    assert.equal(conflict.ok, false);
    assert.equal(conflict.drift[0]?.kind, 'multiple-labels');
    assert.equal(conflict.drift[0]?.issueNumber, 6);
  });


  it('should enforce parity via CLI dry-run config and markdown summary', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-parity-'));
    fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({
      ticketSync: { projectBoard: { projectIds: ['PVT_test'], parityMode: 'enforce' } },
    }));
    const api = createFakeApi();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) =>
      api.fetchImpl(String(url), init as never)) as typeof fetch;
    try {
      const res = await dispatchGovernanceCli([
        'reconcile-ticket-status', '--dry-run', '--format', 'markdown',
      ], { cwd: dir });
      assert.equal(res.statusCode, 422);
      assert.match(res.rawText ?? '', /Delivery Parity Reconcile \(dry-run\)/);
      assert.match(res.rawText ?? '', /Unresolved Drift/);
      assert.equal(api.restCalls.length, 0);
    } finally {
      globalThis.fetch = originalFetch;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  it('should resolve per-owner App tokens for configurable owner logins and support bare-owner lookups', async () => {
    const calls: string[] = [];
    const tokens = await resolveProjectBoardTokens({
      fallbackToken: 'pat-token',
      ownerLogins: ['acme', 'other'],
      getToken: async (owner) => {
        calls.push(owner);
        return `app-${owner}`;
      },
    });
    assert.deepEqual(tokens, ['pat-token', 'app-acme', 'app-other']);
    assert.deepEqual(calls, ['acme', 'other']);

    const { privateKey } = (await import('node:crypto')).generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const authCalls: string[] = [];
    const provider = createGitHubAppTokenProvider({
      appId: '12345',
      privateKeyPem: privateKey,
      fetchImpl: async (url) => {
        authCalls.push(url);
        if (url.endsWith('/users/acme/installation')) return {
          ok: true,
          status: 200,
          async text() { return JSON.stringify({ id: 7 }); },
        };
        if (url.endsWith('/app/installations/7/access_tokens')) return {
          ok: true,
          status: 200,
          async text() { return JSON.stringify({ token: 'ghs_owner' }); },
        };
        return { ok: false, status: 404, async text() { return '{}'; } };
      },
    });
    assert.equal(await provider('acme'), 'ghs_owner');
    assert.ok(authCalls.some((u) => u.endsWith('/users/acme/installation')));
  });

});
