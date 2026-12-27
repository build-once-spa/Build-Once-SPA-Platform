import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { syncIssueCardsWithToken } from '../deliveryProjectGraphql.ts';

describe('syncIssueCardsWithToken', () => {
  it('handles HTTP 403 scope errors gracefully and updates Status + Verification columns', async () => {
    const skipped = await syncIssueCardsWithToken(
      {
        owner: 'a', repo: 'b', issueNumber: 1,
        graphqlUrl: 'https://api.example.test/graphql',
        fetchImpl: async () => new Response('{}', { status: 403 }),
      },
      'tok',
      'Live Verified',
      new Set(),
    );
    assert.match(skipped.skippedReason ?? '', /HTTP 403/);

    let mutations = 0;
    const syncedIds = new Set<string>();
    const res = await syncIssueCardsWithToken(
      {
        owner: 'a', repo: 'b', issueNumber: 1,
        verificationOption: 'QA Verified',
        graphqlUrl: 'https://api.example.test/graphql',
        fetchImpl: async (_url, init) => {
          const body = String(init?.body ?? '');
          if (body.includes('updateProjectV2ItemFieldValue')) {
            mutations += 1;
            return new Response(JSON.stringify({ data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: 'I1' } } } }), { status: 200 });
          }
          return new Response(JSON.stringify({
            data: {
              repository: {
                issue: {
                  projectItems: {
                    nodes: [{
                      id: 'I1',
                      statusValue: { optionId: 'O_OLD' },
                      verificationValue: { optionId: 'V_OLD' },
                      project: {
                        id: 'P1',
                        field: { id: 'F_STATUS', options: [{ id: 'O_DONE', name: 'Live Verified' }] },
                        verificationField: { id: 'F_VER', options: [{ id: 'V_QA', name: 'QA Verified' }] },
                      },
                    }],
                  },
                },
              },
            },
          }), { status: 200 });
        },
      },
      'tok',
      'Live Verified',
      syncedIds,
    );

    assert.equal(res.synced, 1);
    assert.equal(res.updated, 1);
    assert.equal(mutations, 2);
  });
});
