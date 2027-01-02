import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { WATCH_CI_CLI_COMMAND } from '#config/defaults/watchCiCliDefaults.ts';
import { WATCH_CI_VERDICT } from '#pr/watchCi/enums.ts';
import type { WatchCiReport } from '#pr/watchCi/types.ts';
import { handleWatchCi } from '../watchCiController.ts';

const buildGraphqlResponse = (data: unknown): Response =>
  new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } });

describe('cli/governance/gate/watchCiController', () => {
  it('validates required repo flags, --pr integer constraint, and non-negative numeric flags', async () => {
    const missing = await handleWatchCi({
      command: WATCH_CI_CLI_COMMAND,
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(missing.statusCode, 400);

    const badSlug = await handleWatchCi({
      command: WATCH_CI_CLI_COMMAND,
      flags: { repos: 'invalid-slug' },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(badSlug.statusCode, 400);

    const badPr = await handleWatchCi({
      command: WATCH_CI_CLI_COMMAND,
      flags: { repo: 'acme/web', pr: '0' },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(badPr.statusCode, 400);

    const negTimeout = await handleWatchCi({
      command: WATCH_CI_CLI_COMMAND,
      flags: { repo: 'acme/web', 'timeout-sec': '-1' },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(negTimeout.statusCode, 400);
  });

  it('returns 200 on ALL_GREEN, resolves env token, and invokes injected watchCiNotify', async () => {
    let seenAuthHeader = '';
    let notifiedReport: WatchCiReport | undefined;

    const response = await handleWatchCi({
      command: WATCH_CI_CLI_COMMAND,
      flags: {
        repo: 'acme/web',
        pr: '14',
        expected: 'build',
        notify: true,
      },
      cwd: '.',
      services: createGovernanceServices({
        resolveEnv: (name) => (name === 'SYNC_TOKEN' ? 'tok_sync_123' : undefined),
        watchCiNotify: (report) => { notifiedReport = report; },
        fetchImpl: async (_url, init) => {
          const headers = new Headers(init?.headers);
          seenAuthHeader = headers.get('Authorization') ?? '';
          return buildGraphqlResponse({
            r0: {
              pullRequest: {
                number: 14,
                headRefOid: 'abc1234',
                mergeable: 'MERGEABLE',
                commits: {
                  nodes: [{
                    commit: {
                      oid: 'abc1234',
                      statusCheckRollup: {
                        contexts: {
                          nodes: [{
                            __typename: 'CheckRun',
                            name: 'build',
                            status: 'COMPLETED',
                            conclusion: 'SUCCESS',
                          }],
                        },
                      },
                    },
                  }],
                },
              },
            },
          });
        },
      }),
    });

    assert.equal(response.statusCode, 200);
    assert.equal(response.ok, true);
    assert.equal(seenAuthHeader, 'Bearer tok_sync_123');
    assert.equal(notifiedReport?.verdict, WATCH_CI_VERDICT.ALL_GREEN);
    assert.equal(typeof response.rawText, 'string');
  });

  it('returns 422 on CONFLICTING and omits rawText when --json is set', async () => {
    const response = await handleWatchCi({
      command: WATCH_CI_CLI_COMMAND,
      flags: { repos: 'acme/web', json: true },
      cwd: '.',
      services: createGovernanceServices({
        fetchImpl: async () => buildGraphqlResponse({
          r0: {
            pullRequests: {
              nodes: [{
                number: 22,
                headRefOid: 'fff0000',
                mergeable: 'CONFLICTING',
                commits: { nodes: [] },
              }],
            },
          },
        }),
      }),
    });

    assert.equal(response.statusCode, 422);
    assert.equal(response.ok, false);
    assert.equal(response.rawText, undefined);
  });

  it('returns 502 when GraphQL transport fails with HTTP error', async () => {
    const response = await handleWatchCi({
      command: WATCH_CI_CLI_COMMAND,
      flags: { repos: 'acme/web' },
      cwd: '.',
      services: createGovernanceServices({
        fetchImpl: async () => new Response('Bad Gateway', { status: 502 }),
      }),
    });

    assert.equal(response.statusCode, 502);
    assert.equal(response.ok, false);
  });
});
