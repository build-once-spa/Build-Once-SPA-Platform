import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { boardRestCall, listAllRepoIssues } from '../boardReconcilerHelpers.ts';

describe('boardReconcilerHelpers', () => {
  it('filters out pull requests when listing repo issues and surfaces HTTP errors', async () => {
    const issues = await listAllRepoIssues(
      async () => new Response(JSON.stringify([
        {
          number: 1,
          state: 'open',
          labels: [{ name: 'bug' }],
          sub_issues_summary: { total: 2 },
        },
        { number: 2, state: 'open', pull_request: {} },
      ]), { status: 200 }),
      'https://api.example.test',
      'acme',
      'web',
      'tok',
      5000,
    );

    assert.equal(issues.length, 1);
    assert.equal(issues[0]?.subTotal, 2);

    await assert.rejects(
      () => listAllRepoIssues(async () => new Response('err', { status: 500 }), 'https://api.example.test', 'a', 'b', undefined, 5000),
      /HTTP 500/,
    );

    const status = await boardRestCall(async () => new Response(null, { status: 204 }), 'https://api.example.test/x', 'PATCH', 'tok', 5000, { state: 'closed' });
    assert.equal(status, 204);
  });
});
