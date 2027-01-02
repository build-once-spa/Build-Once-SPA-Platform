import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyClosedIssueDeliveryTransition } from '../index.ts';
import type { TrackerFetchLike } from '../index.ts';

interface FakeIssueState {
  state: string;
  stateReason: string;
  labels: string[];
  closedBy: Array<{
    number: number;
    url: string;
    merged: boolean;
    mergeCommit?: { oid: string };
    title?: string;
    repository?: { nameWithOwner: string };
  }>;
}

interface FakeClosedApi {
  issue: FakeIssueState;
  calls: string[];
  restMutations: string[];
  comments: string[];
  fetchImpl: TrackerFetchLike;
}

function createFakeClosedApi(overrides: Partial<FakeIssueState> = {}): FakeClosedApi {
  const issue: FakeIssueState = {
    state: 'CLOSED',
    stateReason: 'COMPLETED',
    labels: ['delivery:in-progress'],
    closedBy: [{
      number: 42,
      url: 'https://github.com/bbcawodu/ai-context/pull/42',
      merged: true,
      mergeCommit: { oid: 'abc1234deadbeef' },
      title: 'docs(context): cross-repo invariant',
      repository: { nameWithOwner: 'bbcawodu/ai-context' },
    }],
    ...overrides,
  };
  const calls: string[] = [];
  const restMutations: string[] = [];
  const comments: string[] = [];

  const fetchImpl: TrackerFetchLike = async (url, init) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(init.body) as Record<string, unknown> : {};
    calls.push(`${method} ${url}`);

    if (url.endsWith('/graphql')) {
      return {
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify({
            data: {
              repository: {
                issue: {
                  state: issue.state,
                  stateReason: issue.stateReason,
                  labels: { nodes: issue.labels.map((name) => ({ name })) },
                  closedByPullRequestsReferences: { nodes: issue.closedBy },
                },
              },
            },
          });
        },
      };
    }

    if (method === 'GET' && /\/issues\/\d+$/.test(url)) {
      return {
        ok: true,
        status: 200,
        async text() { return JSON.stringify({ state: issue.state.toLowerCase(), labels: issue.labels.map((name) => ({ name })) }); },
      };
    }
    if (method === 'POST' && /\/repos\/[^/]+\/[^/]+\/labels$/.test(url)) {
      return { ok: true, status: 201, async text() { return '{}'; } };
    }
    if (method === 'POST' && url.endsWith('/labels')) {
      const labels = Array.isArray(body['labels']) ? body['labels'] as string[] : [];
      for (const label of labels) if (!issue.labels.includes(label)) issue.labels.push(label);
      restMutations.push(`ADD ${labels.join(',')}`);
      return { ok: true, status: 200, async text() { return '{}'; } };
    }
    if (method === 'POST' && /\/issues\/\d+\/comments$/.test(url)) {
      comments.push(String(body['body'] ?? ''));
      return { ok: true, status: 201, async text() { return '{}'; } };
    }
    if (method === 'DELETE' && /\/labels\//.test(url)) {
      const label = decodeURIComponent(url.split('/labels/')[1] ?? '');
      issue.labels = issue.labels.filter((name) => name !== label);
      restMutations.push(`REMOVE ${label}`);
      return { ok: true, status: 200, async text() { return '{}'; } };
    }
    if (method === 'PATCH' && /\/issues\/\d+$/.test(url) && typeof body['state'] === 'string') {
      issue.state = body['state'].toUpperCase();
      restMutations.push(`STATE ${body['state']}`);
      return { ok: true, status: 200, async text() { return '{}'; } };
    }

    return { ok: true, status: 200, async text() { return '{}'; } };
  };

  return {
    issue,
    calls,
    restMutations,
    comments,
    fetchImpl,
  };
}

describe('closed-issue delivery FSM trigger for cross-repo closing PRs (#202)', () => {
  it('should advance a closed delivery:in-progress ticket via pr-merged using merged cross-repo closing PR metadata', async () => {
    const api = createFakeClosedApi();
    const result = await applyClosedIssueDeliveryTransition({
      owner: 'build-once-spa',
      repo: 'Build-Once-SPA-Platform',
      issueNumber: 183,
      fetchImpl: api.fetchImpl,
      syncProjects: false,
      cascadeParentRollup: false,
      token: 'test-token',
    });

    assert.equal(result.ok, true);
    assert.equal(result.closingPullRequest?.owner, 'bbcawodu');
    assert.equal(result.closingPullRequest?.repo, 'ai-context');
    assert.equal(result.closingPullRequest?.number, 42);
    assert.equal(result.closingPullRequest?.url, 'https://github.com/bbcawodu/ai-context/pull/42');
    assert.equal(result.report?.event, 'pr-merged');
    assert.equal(result.report?.results[0]?.plan.previousState, 'delivery:in-progress');
    assert.equal(result.report?.results[0]?.plan.nextState, 'delivery:merged-pending-prod');
    assert.equal(api.issue.state, 'OPEN');
    assert.ok(api.issue.labels.includes('delivery:merged-pending-prod'));
    assert.equal(api.issue.labels.includes('delivery:in-progress'), false);
    assert.ok(api.restMutations.some((entry) => entry.startsWith('STATE open')));
  });

  it('should skip auto-advance when closed as not planned or without any merged closing PR reference', async () => {
    const notPlanned = createFakeClosedApi({ stateReason: 'NOT_PLANNED' });
    const first = await applyClosedIssueDeliveryTransition({
      owner: 'o', repo: 'r', issueNumber: 9, fetchImpl: notPlanned.fetchImpl, syncProjects: false, cascadeParentRollup: false,
    });
    assert.equal(first.skipped, 'closed-as-not-planned');
    assert.equal(notPlanned.restMutations.length, 0);

    const unmerged = createFakeClosedApi({
      closedBy: [{
        number: 5,
        url: 'https://github.com/o/r/pull/5',
        merged: false,
        repository: { nameWithOwner: 'o/r' },
      }],
    });
    const second = await applyClosedIssueDeliveryTransition({
      owner: 'o', repo: 'r', issueNumber: 10, fetchImpl: unmerged.fetchImpl, syncProjects: false, cascadeParentRollup: false,
    });
    assert.equal(second.skipped, 'no-merged-closing-pr');
    assert.equal(unmerged.restMutations.length, 0);
    assert.equal(unmerged.issue.state, 'CLOSED');
  });

  it('should skip when the issue has no active delivery label or is already open', async () => {
    const alreadyVerified = createFakeClosedApi({ labels: ['delivery:live-verified'] });
    const first = await applyClosedIssueDeliveryTransition({
      owner: 'o', repo: 'r', issueNumber: 11, fetchImpl: alreadyVerified.fetchImpl, syncProjects: false, cascadeParentRollup: false,
    });
    assert.equal(first.skipped, 'no-active-delivery-label');
    assert.equal(alreadyVerified.restMutations.length, 0);

    const openIssue = createFakeClosedApi({ state: 'OPEN' });
    const second = await applyClosedIssueDeliveryTransition({
      owner: 'o', repo: 'r', issueNumber: 12, fetchImpl: openIssue.fetchImpl, syncProjects: false, cascadeParentRollup: false,
    });
    assert.equal(second.skipped, 'issue-not-closed');
  });

  it('should send a brace-balanced GraphQL query with closedByPullRequestsReferences', async () => {
    let query = '';
    const api = createFakeClosedApi();
    const fetchImpl: TrackerFetchLike = async (url, init) => {
      if (url.endsWith('/graphql') && typeof init?.body === 'string') {
        query = String((JSON.parse(init.body) as { query?: string }).query ?? '');
      }
      return api.fetchImpl(url, init);
    };

    await applyClosedIssueDeliveryTransition({
      owner: 'o', repo: 'r', issueNumber: 13, fetchImpl, syncProjects: false, cascadeParentRollup: false,
    });

    let depth = 0;
    for (const char of query) {
      if (char === '{') depth += 1;
      if (char === '}') depth -= 1;
      assert.ok(depth >= 0);
    }
    assert.equal(depth, 0);
    assert.match(query, /closedByPullRequestsReferences\(first:10\)/);
  });
});
