import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { reconcileProjectV2BoardsById } from '../projectBoardDirectSync.ts';

describe('reconcileProjectV2BoardsById', () => {
  it('tracks skipped boards on 403 and updates drifted cards when access succeeds', async () => {
    const denied = await reconcileProjectV2BoardsById({
      projectIds: ['PVT_NO'],
      token: 'tok',
      graphqlUrl: 'https://api.example.test/graphql',
      fetchImpl: async () => new Response('{}', { status: 403 }),
    });
    assert.deepEqual(denied.skippedProjects, ['PVT_NO']);
    assert.match(denied.skippedReason ?? '', /access denied/);

    const okRes = await reconcileProjectV2BoardsById({
      projectIds: ['PVT_YES'],
      token: 'tok',
      graphqlUrl: 'https://api.example.test/graphql',
      fetchImpl: async (_url, init) => {
        const body = String(init?.body ?? '');
        if (body.includes('updateProjectV2ItemFieldValue')) {
          return new Response(JSON.stringify({ data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: 'I1' } } } }), { status: 200 });
        }
        return new Response(JSON.stringify({
          data: {
            node: {
              id: 'PVT_YES',
              field: { id: 'F1', options: [{ id: 'O_WIP', name: 'In Progress' }] },
              items: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: [{
                  id: 'I1',
                  statusValue: { optionId: 'O_BACKLOG' },
                  content: {
                    number: 3,
                    state: 'OPEN',
                    repository: { nameWithOwner: 'acme/web' },
                    labels: { nodes: [{ name: 'delivery:in-progress' }] },
                  },
                }],
              },
            },
          },
        }), { status: 200 });
      },
    });
    assert.equal(okRes.boardsScanned, 1);
    assert.equal(okRes.itemsUpdated, 1);
  });
});
