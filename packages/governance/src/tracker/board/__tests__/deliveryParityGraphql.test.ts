import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { graphQl, resolveGraphqlUrl, rest } from '../deliveryParityGraphql.ts';

describe('deliveryParityGraphql', () => {
  it('derives GraphQL URLs and executes GraphQL/REST requests', async () => {
    assert.equal(resolveGraphqlUrl({ projectIds: [] }), 'https://api.github.com/graphql');
    assert.equal(resolveGraphqlUrl({ projectIds: [], apiBaseUrl: 'https://ghes.test/api/v3' }), 'https://ghes.test/api/graphql');

    const gql = await graphQl(
      async () => new Response(JSON.stringify({ data: { node: null }, errors: [{ type: 'FORBIDDEN', message: 'no' }] }), { status: 200 }),
      'https://api.example.test/graphql',
      'tok',
      5000,
      'query {}',
      {},
    );
    assert.equal(gql.payload.errors?.[0]?.type, 'FORBIDDEN');

    const status = await rest(async () => new Response(null, { status: 204 }), 'https://api.example.test/x', 'DELETE', 'tok', 5000);
    assert.equal(status, 204);
  });
});
