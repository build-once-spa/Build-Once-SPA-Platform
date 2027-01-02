import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DELIVERY_STATE_TO_PROJECT_STATUS, syncIssueProjectV2Status } from '../deliveryProjectSync.ts';

describe('syncIssueProjectV2Status', () => {
  it('returns early when no target column can be resolved and syncs via extraProjectIds fallback', async () => {
    const noTarget = await syncIssueProjectV2Status({ owner: 'a', repo: 'b', issueNumber: 1 });
    assert.equal(noTarget.syncedProjects, 0);
    assert.match(noTarget.skippedReason ?? '', /No target column/);
    assert.equal(DELIVERY_STATE_TO_PROJECT_STATUS['delivery:in-progress'], 'In Progress');

    const res = await syncIssueProjectV2Status({
      owner: 'a',
      repo: 'b',
      issueNumber: 7,
      nextState: 'delivery:live-verified',
      extraProjectIds: ['PVT_EXTRA'],
      token: 'tok',
      graphqlUrl: 'https://api.example.test/graphql',
      fetchImpl: async (_url, init) => {
        const q = String(init?.body ?? '');
        if (q.includes('node(id:$projectId)')) {
          return new Response(JSON.stringify({
            data: {
              node: {
                id: 'PVT_EXTRA',
                field: { id: 'F1', options: [{ id: 'OPT_DONE', name: 'Live Verified' }] },
                items: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [{
                    id: 'ITEM_7',
                    statusValue: { optionId: 'OPT_OLD' },
                    content: {
                      number: 7,
                      state: 'CLOSED',
                      repository: { nameWithOwner: 'a/b' },
                      labels: { nodes: [] },
                    },
                  }],
                },
              },
            },
          }), { status: 200 });
        }
        if (q.includes('updateProjectV2ItemFieldValue')) {
          return new Response(JSON.stringify({ data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: 'ITEM_7' } } } }), { status: 200 });
        }
        return new Response(JSON.stringify({ data: { repository: { issue: { projectItems: { nodes: [] } } } } }), { status: 200 });
      },
    });
    assert.equal(res.updatedProjects, 1);
  });
});
