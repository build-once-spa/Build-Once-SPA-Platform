import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CHECK_RUN_CONCLUSION, CHECK_RUN_STATUS } from '#pr/ciCompleteness/checkRunEnums.ts';
import { PR_MERGEABLE_STATE } from '../enums.ts';
import {
  buildBatchedWatchQuery,
  createGithubWatchCiTransport,
  parseBatchedWatchResponse,
} from '../githubGraphqlTransport.ts';
import { extractJobIdFromDetailsUrl } from '../githubJobLogTransport.ts';

describe('pr/watchCi/githubGraphqlTransport', () => {
  it('builds a single aliased GraphQL query across multiple repositories', () => {
    const query = buildBatchedWatchQuery([
      { owner: 'acme', repo: 'platform' },
      { owner: 'acme', repo: 'web', prNumber: 77 },
    ]);
    assert.match(query, /r0: repository\(owner: "acme", name: "platform"\)/);
    assert.match(query, /pullRequests\(states: OPEN, first: 20\)/);
    assert.match(query, /r1: repository\(owner: "acme", name: "web"\)/);
    assert.match(query, /pullRequest\(number: 77\)/);
  });

  it('parses aliased GraphQL responses including CheckRun and StatusContext nodes', () => {
    const targets = [
      { owner: 'acme', repo: 'platform' },
      { owner: 'acme', repo: 'web', prNumber: 77 },
    ];
    const payload = {
      data: {
        r0: {
          pullRequests: {
            nodes: [
              {
                number: 12,
                title: 'feat: core',
                url: 'https://github.com/acme/platform/pull/12',
                headRefOid: 'abc1234',
                mergeable: 'MERGEABLE',
                commits: {
                  nodes: [
                    {
                      commit: {
                        oid: 'abc1234',
                        statusCheckRollup: {
                          contexts: {
                            nodes: [
                              {
                                __typename: 'CheckRun',
                                name: 'unit-tests',
                                status: 'COMPLETED',
                                conclusion: 'FAILURE',
                                detailsUrl: 'https://github.com/acme/platform/actions/runs/99/job/555123',
                              },
                            ],
                          },
                        },
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
        r1: {
          pullRequest: {
            number: 77,
            headRefOid: 'def5678',
            mergeable: 'CONFLICTING',
            commits: {
              nodes: [
                {
                  commit: {
                    oid: 'def5678',
                    statusCheckRollup: {
                      contexts: {
                        nodes: [
                          {
                            __typename: 'StatusContext',
                            context: 'ci/vercel',
                            state: 'SUCCESS',
                            targetUrl: 'https://vercel.test/77',
                          },
                        ],
                      },
                    },
                  },
                },
              ],
            },
          },
        },
      },
    };

    const snapshots = parseBatchedWatchResponse(payload, targets);
    assert.equal(snapshots.length, 2);
    assert.equal(snapshots[0]?.mergeable, PR_MERGEABLE_STATE.MERGEABLE);
    assert.equal(snapshots[0]?.checks[0]?.conclusion, CHECK_RUN_CONCLUSION.FAILURE);
    assert.equal(snapshots[1]?.mergeable, PR_MERGEABLE_STATE.CONFLICTING);
    assert.equal(snapshots[1]?.checks[0]?.status, CHECK_RUN_STATUS.COMPLETED);
    assert.equal(snapshots[1]?.checks[0]?.conclusion, CHECK_RUN_CONCLUSION.SUCCESS);
  });

  it('extracts job IDs from GitHub Actions detailsUrl and fetches log tails with graceful fallback', async () => {
    assert.equal(extractJobIdFromDetailsUrl('https://github.com/acme/web/actions/runs/10/job/987654'), '987654');
    assert.equal(extractJobIdFromDetailsUrl('https://example.com/no-job-id'), undefined);

    const transport = createGithubWatchCiTransport({
      apiBase: 'https://api.github.test',
      token: 'secret-tok',
      fetchImpl: async (input) => {
        const url = String(input);
        if (url.endsWith('/actions/jobs/987654/logs')) {
          return new Response('line1\nline2\nline3\nline4\n', { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      },
    });

    const tail = await transport.fetchFailedJobLog?.('acme', 'web', '987654', 2);
    assert.deepEqual(tail, ['line3', 'line4']);

    const missing = await transport.fetchFailedJobLog?.('acme', 'web', '000', 2);
    assert.deepEqual(missing, []);
  });
});
