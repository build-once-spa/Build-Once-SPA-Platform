import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyGitHubParentDeliveryMutation, renderParentRollupComment } from '../parentRollupMutation.ts';

describe('parentRollupMutation', () => {
  it('renders parent rollup markdown and mutates labels/boards cleanly', async () => {
    const decision = {
      deliveryState: 'delivery:in-progress' as const,
      boardColumn: 'In Progress',
      issueState: 'open' as const,
      completedCount: 1,
      activeCount: 2,
      totalCount: 2,
    };

    const comment = renderParentRollupComment(
      '<!-- marker -->',
      [
        {
          ref: {
            owner: 'a',
            repo: 'b',
            number: 1,
          },
          title: 'Done',
          state: 'CLOSED',
          url: 'u1',
          labels: ['delivery:live-verified'],
        },
        {
          ref: {
            owner: 'a',
            repo: 'b',
            number: 2,
          },
          title: 'WIP',
          state: 'OPEN',
          url: 'u2',
          labels: ['delivery:in-progress'],
        },
      ],
      decision,
    );
    assert.match(comment, /- \[x\] a\/b#1 — Done/);
    assert.match(comment, /- \[ \] a\/b#2 — WIP/);

    const calls: string[] = [];
    const res = await applyGitHubParentDeliveryMutation(
      {
        ref: {
          owner: 'a',
          repo: 'b',
          number: 10,
        },
        title: 'Epic',
        state: 'OPEN',
        url: 'u10',
        labels: ['delivery:remediating'],
      },
      decision,
      {
        token: 'tok',
        apiBaseUrl: 'https://api.example.test',
        graphqlUrl: 'https://api.example.test/graphql',
        fetchImpl: async (url, init) => {
          calls.push(`${init?.method ?? 'GET'} ${url}`);
          if (url.endsWith('/graphql')) return new Response(JSON.stringify({ data: { repository: { issue: { projectItems: { nodes: [] } } } } }), { status: 200 });
          return new Response('{}', { status: 200 });
        },
      },
    );
    assert.equal(res.syncedProjects, 0);
    assert.ok(calls.some((c) => c.startsWith('DELETE ') && c.includes('delivery%3Aremediating')));
    assert.ok(calls.some((c) => c.startsWith('POST ') && c.endsWith('/labels')));
  });
});
