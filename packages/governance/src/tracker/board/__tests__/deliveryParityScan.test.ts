import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveProjectBoardTokens, scanProjects } from '../deliveryParityScan.ts';

describe('deliveryParityScan', () => {
  it('deduplicates token candidates and scans paginated ProjectV2 boards', async () => {
    const tokens = await resolveProjectBoardTokens({
      fallbackToken: 'fb',
      token: 'exp',
      ownerLogins: ['acme'],
      getToken: async () => 'app-tok',
    });
    assert.deepEqual(tokens, ['fb', 'app-tok', 'exp']);

    let page = 0;
    const res = await scanProjects(
      { projectIds: ['PVT_1'] },
      async () => {
        page += 1;
        return new Response(JSON.stringify({
          data: {
            node: {
              id: 'PVT_1',
              field: { id: 'F1', options: [{ id: 'O1', name: 'In Progress' }] },
              items: {
                pageInfo: { hasNextPage: page === 1, endCursor: page === 1 ? 'C1' : null },
                nodes: [{
                  id: `I${page}`,
                  statusValue: { optionId: 'O1', name: 'In Progress' },
                  content: {
                    number: page,
                    state: 'OPEN',
                    title: 'T',
                    repository: { nameWithOwner: 'acme/web' },
                    labels: { nodes: [] },
                  },
                }],
              },
            },
          },
        }), { status: 200 });
      },
      'https://api.example.test/graphql',
      ['tok'],
      ['PVT_1'],
      ['PVT_1'],
    );
    assert.equal(res.boardsScanned, 1);
    assert.equal(res.itemsScanned, 2);
  });
});
