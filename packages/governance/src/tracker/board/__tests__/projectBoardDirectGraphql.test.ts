import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveBoardSyncPolicy } from '../boardSyncPolicy.ts';
import {
  buildProjectOptionMap,
  deriveDirectTargetColumn,
  hasDirectProjectErrors,
  resolveDirectGraphqlUrl,
  runDirectGraphQl,
} from '../projectBoardDirectGraphql.ts';

describe('projectBoardDirectGraphql', () => {
  it('resolves URLs, option maps, target columns, and GraphQL responses', async () => {
    assert.equal(resolveDirectGraphqlUrl({}), 'https://api.github.com/graphql');
    assert.equal(resolveDirectGraphqlUrl({ apiBaseUrl: 'https://ghes.test/api/v3' }), 'https://ghes.test/api/graphql');
    assert.equal(hasDirectProjectErrors({ errors: [{ message: 'fail' }] }), true);

    const optMap = buildProjectOptionMap({ id: 'F1', options: [{ id: 'O1', name: 'Backlog' }] });
    assert.equal(optMap.get('Backlog'), 'O1');

    const policy = resolveBoardSyncPolicy();
    assert.equal(deriveDirectTargetColumn('OPEN', ['delivery:remediating'], policy), 'Remediating');
    assert.equal(deriveDirectTargetColumn('OPEN', [], policy, { slug: 'a/b#1', targetColumn: 'Custom' }), 'Custom');

    const res = await runDirectGraphQl(
      async () => new Response(JSON.stringify({ data: { node: null } }), { status: 200 }),
      'https://api.example.test/graphql',
      'tok',
      5000,
      'query {}',
      {},
    );
    assert.equal(res.status, 200);
  });
});
