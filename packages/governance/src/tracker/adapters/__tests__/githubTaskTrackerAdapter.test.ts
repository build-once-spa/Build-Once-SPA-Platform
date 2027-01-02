import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGitHubTaskTrackerAdapter } from '../githubTaskTrackerAdapter.ts';

describe('createGitHubTaskTrackerAdapter', () => {
  it('enforces github provider refs and maps hierarchy, dryRun transitions, and drift candidates', async () => {
    const adapter = createGitHubTaskTrackerAdapter({
      apiBaseUrl: 'https://api.example.test',
      graphqlUrl: 'https://api.example.test/graphql',
      token: 'tok',
      fetchImpl: async (url) => {
        if (url.endsWith('/issues/2')) return new Response(JSON.stringify({
          number: 2,
          title: 'Task',
          state: 'open',
          labels: [{ name: 'delivery:in-progress' }],
        }), { status: 200 });
        if (url.endsWith('/issues/2/parent')) return new Response('', { status: 404 });
        if (url.includes('/issues?state=open')) return new Response(JSON.stringify([{
          number: 2,
          title: 'Task',
          state: 'open',
          labels: [],
          sub_issues_summary: { total: 2, completed: 1 },
        }]), { status: 200 });
        return new Response('[]', { status: 200 });
      },
    });

    await assert.rejects(
      () => adapter.getWorkItemHierarchy({ provider: 'jira', key: 'PROJ-1', projectKey: 'PROJ' }),
      /expects provider "github"/,
    );

    const hierarchy = await adapter.getWorkItemHierarchy({
      provider: 'github',
      owner: 'a',
      repo: 'b',
      number: 2,
    });
    assert.equal(hierarchy.item.deliveryState, 'delivery:in-progress');

    const dry = await adapter.transitionDeliveryState(
      {
        provider: 'github',
        owner: 'a',
        repo: 'b',
        number: 2,
      },
      'pr-merged',
      { dryRun: true, commitSha: 'abc' },
    );
    assert.equal(dry.mutated, false);
    assert.equal(dry.plan.nextState, 'delivery:merged-pending-prod');

    const drift = await adapter.listDriftCandidates('a/b', '2026-12-20T00:00:00Z');
    assert.equal(drift.openItems.length, 1);
  });
});
