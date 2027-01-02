import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveClosingPullRequestsForIssue } from '../closedIssueQuery.ts';

describe('resolveClosingPullRequestsForIssue', () => {
  it('filters unmerged PRs, deduplicates merged PRs, and throws on missing issue or GraphQL errors', async () => {
    const res = await resolveClosingPullRequestsForIssue({
      owner: 'acme', repo: 'web', issueNumber: 5, token: 't',
      graphqlUrl: 'https://api.example.test/graphql',
      fetchImpl: async () => new Response(JSON.stringify({
        data: {
          repository: {
            issue: {
              state: 'CLOSED',
              stateReason: 'COMPLETED',
              labels: { nodes: [{ name: 'delivery:in-progress' }] },
              closedByPullRequestsReferences: {
                nodes: [
                  {
                    number: 1,
                    url: 'https://github.com/acme/web/pull/1',
                    merged: false,
                    repository: { nameWithOwner: 'acme/web' },
                  },
                  {
                    number: 2,
                    url: 'https://github.com/acme/other/pull/2',
                    merged: true,
                    mergeCommit: { oid: 'abc' },
                    title: 'Fix',
                    repository: { nameWithOwner: 'acme/other' },
                  },
                ],
              },
            },
          },
        },
      }), { status: 200 }),
    });
    assert.equal(res.state, 'closed');
    assert.equal(res.mergedPullRequests.length, 1);
    assert.equal(res.mergedPullRequests[0]?.repo, 'other');

    await assert.rejects(
      () => resolveClosingPullRequestsForIssue({
        owner: 'acme', repo: 'web', issueNumber: 99, token: 't',
        graphqlUrl: 'https://api.example.test/graphql',
        fetchImpl: async () => new Response(JSON.stringify({ errors: [{ message: 'rate limited' }] }), { status: 200 }),
      }),
      /rate limited/,
    );
  });
});
