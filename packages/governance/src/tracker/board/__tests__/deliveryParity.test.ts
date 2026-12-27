import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { reconcileDeliveryParity } from '../deliveryParity.ts';

describe('reconcileDeliveryParity', () => {
  it('reports project-access drift on 403 and reconciles matching boards cleanly', async () => {
    const denied = await reconcileDeliveryParity({
      projectIds: ['PVT_DENIED'],
      token: 'tok',
      graphqlUrl: 'https://api.example.test/graphql',
      fetchImpl: async () => new Response(JSON.stringify({ message: 'forbidden' }), { status: 403 }),
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.drift[0]?.kind, 'project-access');

    const clean = await reconcileDeliveryParity({
      projectIds: ['PVT_OK'],
      token: 'tok',
      graphqlUrl: 'https://api.example.test/graphql',
      fetchImpl: async () => new Response(JSON.stringify({
        data: {
          node: {
            id: 'PVT_OK',
            field: { id: 'F1', options: [{ id: 'OPT_WIP', name: 'In Progress' }] },
            items: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [{
                id: 'ITEM_1',
                statusValue: { optionId: 'OPT_WIP', name: 'In Progress' },
                content: {
                  number: 1, state: 'OPEN', title: 'Task',
                  repository: { nameWithOwner: 'acme/web' },
                  labels: { nodes: [{ name: 'delivery:in-progress' }] },
                },
              }],
            },
          },
        },
      }), { status: 200 }),
    });
    assert.equal(clean.ok, true);
    assert.equal(clean.boardsScanned, 1);
  });
});
