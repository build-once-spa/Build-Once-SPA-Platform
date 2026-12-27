import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { graphQl, hasErrors, resolveGraphqlUrl, scanBoard } from '../priorityScoreGraphql.ts';

describe('priorityScoreGraphql', () => {
  it('resolves GHES vs github.com GraphQL URLs and parses GraphQL responses', async () => {
    assert.equal(resolveGraphqlUrl({ projectIds: [] }), 'https://api.github.com/graphql');
    assert.equal(resolveGraphqlUrl({ projectIds: [], apiBaseUrl: 'https://ghes.example.test/api/v3' }), 'https://ghes.example.test/api/graphql');
    assert.equal(hasErrors({ errors: [{ message: 'bad' }] }), true);

    const res = await graphQl(
      async () => new Response(JSON.stringify({ data: { node: null } }), { status: 200 }),
      'https://api.example.test/graphql',
      'tok',
      5000,
      'query {}',
      {},
    );
    assert.equal(res.status, 200);

    const emptyScan = await scanBoard(
      { projectIds: ['P1'] },
      async () => new Response(JSON.stringify({ message: 'unauthorized' }), { status: 401 }),
      'https://api.example.test/graphql',
      ['tok'],
      'P1',
    );
    assert.equal(emptyScan.board, undefined);
  });
});
