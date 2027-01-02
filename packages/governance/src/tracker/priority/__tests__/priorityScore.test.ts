import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { reconcilePriorityScore } from '../priorityScore.ts';

describe('reconcilePriorityScore', () => {
  it('computes and updates Priority Score across scanned ProjectV2 boards', async () => {
    let updatedValue: unknown;
    const report = await reconcilePriorityScore({
      projectIds: ['PVT_1'],
      token: 'tok',
      graphqlUrl: 'https://api.example.test/graphql',
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { query?: string; variables?: Record<string, unknown> };
        if (body.query?.includes('updateProjectV2ItemFieldValue')) {
          updatedValue = body.variables?.['number'];
          return new Response(JSON.stringify({ data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: 'I1' } } } }), { status: 200 });
        }
        return new Response(JSON.stringify({
          data: {
            node: {
              id: 'PVT_1',
              fields: {
                nodes: [
                  { id: 'F_SCORE', name: 'Priority Score', dataType: 'NUMBER' },
                  { id: 'F_ROI', name: 'ROI', dataType: 'NUMBER' },
                  { id: 'F_EFF', name: 'Effort Points', dataType: 'NUMBER' },
                ],
              },
              items: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: [{
                  id: 'I1',
                  content: {
                    number: 10,
                    state: 'OPEN',
                    title: 'Task',
                    repository: { nameWithOwner: 'acme/web' },
                  },
                  fieldValues: {
                    nodes: [
                      { number: 9, field: { name: 'ROI' } },
                      { number: 3, field: { name: 'Effort Points' } },
                    ],
                  },
                }],
              },
            },
          },
        }), { status: 200 });
      },
    });

    assert.equal(report.ok, true);
    assert.equal(report.valuesUpdated, 1);
    assert.equal(updatedValue, 3);
  });
});
