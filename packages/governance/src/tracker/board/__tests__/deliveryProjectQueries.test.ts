import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  deriveProjectGraphqlUrl,
  extractProjectErrorsAndNodes,
  postProjectGraphQl,
} from '../deliveryProjectQueries.ts';

describe('deliveryProjectQueries', () => {
  it('derives GraphQL URLs and extracts scope errors and project item nodes', async () => {
    assert.equal(deriveProjectGraphqlUrl(), 'https://api.github.com/graphql');
    assert.equal(deriveProjectGraphqlUrl('https://ghes.test/api/v3/'), 'https://ghes.test/api/graphql');

    const scope = extractProjectErrorsAndNodes({ errors: [{ type: 'INSUFFICIENT_SCOPES', message: 'need project' }] });
    assert.match(scope.scopeError ?? '', /need project/);

    const parsed = extractProjectErrorsAndNodes({
      data: {
        repository: {
          issue: {
            projectItems: {
              nodes: [{
                id: 'I1',
                statusValue: { optionId: 'O1' },
                project: { id: 'P1', field: { id: 'F1', options: [{ id: 'O1', name: 'In Progress' }] } },
              }],
            },
          },
        },
      },
    });
    assert.equal(parsed.nodes[0]?.projectId, 'P1');
    assert.equal(parsed.nodes[0]?.statusOptions?.[0]?.name, 'In Progress');

    const post = await postProjectGraphQl(
      async () => new Response(JSON.stringify({ data: {} }), { status: 200 }),
      'https://api.example.test/graphql',
      'tok',
      5000,
      'query {}',
      {},
    );
    assert.equal(post.status, 200);
  });
});
