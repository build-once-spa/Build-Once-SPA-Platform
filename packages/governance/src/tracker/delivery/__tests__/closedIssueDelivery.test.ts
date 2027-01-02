import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyClosedIssueDeliveryTransition } from '../closedIssueDelivery.ts';

describe('applyClosedIssueDeliveryTransition', () => {
  it('skips non-closed or NOT_PLANNED issues and advances active issues with merged closing PRs', async () => {
    const notPlanned = await applyClosedIssueDeliveryTransition({
      owner: 'acme', repo: 'web', issueNumber: 1, token: 't',
      graphqlUrl: 'https://api.example.test/graphql',
      fetchImpl: async () => new Response(JSON.stringify({
        data: {
          repository: {
            issue: {
              state: 'CLOSED',
              stateReason: 'NOT_PLANNED',
              labels: { nodes: [{ name: 'delivery:in-progress' }] },
              closedByPullRequestsReferences: { nodes: [] },
            }
          }
        },
      }), { status: 200 }),
    });
    assert.equal(notPlanned.skipped, 'closed-as-not-planned');

    const advanced = await applyClosedIssueDeliveryTransition({
      owner: 'acme', repo: 'web', issueNumber: 2, token: 't', dryRun: true,
      apiBaseUrl: 'https://api.example.test',
      graphqlUrl: 'https://api.example.test/graphql',
      fetchImpl: async (url) => {
        if (url.endsWith('/graphql')) {
          return new Response(JSON.stringify({
            data: {
              repository: {
                issue: {
                  state: 'CLOSED', stateReason: 'COMPLETED',
                  labels: { nodes: [{ name: 'delivery:in-progress' }] },
                  closedByPullRequestsReferences: {
                    nodes: [{
                      number: 9,
                      url: 'https://github.com/acme/web/pull/9',
                      merged: true,
                      mergeCommit: { oid: 'deadbeef' },
                      repository: { nameWithOwner: 'acme/web' },
                    }],
                  },
                },
              },
            },
          }), { status: 200 });
        }
        return new Response(JSON.stringify({ state: 'closed', labels: [{ name: 'delivery:in-progress' }] }), { status: 200 });
      },
    });
    assert.equal(advanced.skipped, undefined);
    assert.equal(advanced.closingPullRequest?.number, 9);
    assert.equal(advanced.report?.results[0]?.plan.nextState, 'delivery:merged-pending-prod');
  });
});
