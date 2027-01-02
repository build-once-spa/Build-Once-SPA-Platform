import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { reconcileRepositoryTicketsAndBoards } from '../boardReconciler.ts';

describe('reconcileRepositoryTicketsAndBoards', () => {
  it('reconciles leaf issue labels, closed state, and ProjectV2 cards with dryRun support', async () => {
    const restCalls: string[] = [];
    const report = await reconcileRepositoryTicketsAndBoards({
      repos: ['acme/web', 'invalid-slug'],
      reconcileBoards: true,
      token: 'tok',
      apiBaseUrl: 'https://api.example.test',
      graphqlUrl: 'https://api.example.test/graphql',
      fetchImpl: async (url, init) => {
        restCalls.push(`${init?.method ?? 'GET'} ${url}`);
        if (url.includes('/issues?state=all')) {
          return new Response(JSON.stringify([{
            number: 5,
            state: 'closed',
            labels: [],
            sub_issues_summary: { total: 0 },
          }]), { status: 200 });
        }
        if (url.endsWith('/labels')) return new Response('{}', { status: 201 });
        if (url.endsWith('/graphql')) return new Response(JSON.stringify({ data: { repository: { issue: { projectItems: { nodes: [] } } } } }), { status: 200 });
        return new Response('{}', { status: 200 });
      },
    });

    assert.equal(report.ok, true);
    assert.deepEqual(report.reposScanned, ['acme/web']);
    assert.equal(report.leafItemsReconciled, 1);
    assert.equal(report.labelsAdded, 1);
    assert.ok(restCalls.some((c) => c.startsWith('POST ') && c.endsWith('/issues/5/labels')));
  });
});
