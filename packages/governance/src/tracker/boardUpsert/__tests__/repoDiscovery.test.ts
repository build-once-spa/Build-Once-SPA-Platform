import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_BOARD_UPSERT_OWNERS, discoverRepositories } from '../repoDiscovery.ts';

function jsonRes(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

describe('boardUpsert/repoDiscovery', () => {
  it('discovers paginated repos across default owners, excludes archived and excluded slugs, and retries rate limits', async () => {
    const sleepCalls: number[] = [];
    let attempt = 0;

    const report = await discoverRepositories({
      baseDelayMs: 10,
      sleep: async (ms) => { sleepCalls.push(ms); },
      fetchImpl: async (_url, init) => {
        const parsed = JSON.parse(String(init?.body ?? '{}')) as { variables?: { owner?: string; cursor?: string | null } };
        const owner = parsed.variables?.owner ?? '';
        const cursor = parsed.variables?.cursor ?? null;

        if (owner === 'bbcawodu' && attempt === 0) {
          attempt += 1;
          return jsonRes({ errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] }, 429);
        }

        if (owner === 'bbcawodu' && cursor === null) {
          return jsonRes({
            data: {
              repositoryOwner: {
                repositories: {
                  pageInfo: { hasNextPage: true, endCursor: 'c1' },
                  nodes: [
                    { nameWithOwner: 'bbcawodu/portfolio', isArchived: false },
                    { nameWithOwner: 'bbcawodu/old-archive', isArchived: true },
                  ],
                },
              },
            },
          });
        }

        if (owner === 'bbcawodu' && cursor === 'c1') {
          return jsonRes({
            data: {
              repositoryOwner: {
                repositories: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [{ nameWithOwner: 'bbcawodu/engineering-rfcs', isArchived: false }],
                },
              },
            },
          });
        }

        return jsonRes({
          data: {
            repositoryOwner: {
              repositories: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: [{ nameWithOwner: `${owner}/core`, isArchived: false }],
              },
            },
          },
        });
      },
      excludeRepos: ['bbcawodu/engineering-rfcs'],
    });

    assert.equal(DEFAULT_BOARD_UPSERT_OWNERS.length, 3);
    assert.equal(report.ok, true);
    assert.deepEqual(report.repos, ['bbcawodu/portfolio', 'build-once-spa/core', 'openwebclient/core']);
    assert.equal(report.archivedSkippedCount, 1);
    assert.equal(report.excludedCount, 1);
    assert.deepEqual(sleepCalls, [10]);
  });

  it('includes archived repos when includeArchived=true and handles explicit valid/invalid repos', async () => {
    const report = await discoverRepositories({
      repos: ['build-once-spa/Build-Once-SPA-Platform', 'bad-slug'],
      includeArchived: true,
    });

    assert.equal(report.ok, false);
    assert.deepEqual(report.repos, ['build-once-spa/Build-Once-SPA-Platform']);
    assert.match(report.errors[0] ?? '', /Invalid repository slug/);
  });

  it('fails closed with actionable scope diagnostic when token lacks project/read:org/repo scopes', async () => {
    const report = await discoverRepositories({
      owners: ['openwebclient'],
      maxRetries: 0,
      fetchImpl: async () => jsonRes({ errors: [{ type: 'INSUFFICIENT_SCOPES', message: 'requires read:org' }] }, 403),
    });

    assert.equal(report.ok, false);
    assert.equal(report.repos.length, 0);
    assert.match(report.errors[0] ?? '', /project.*read:org.*repo/);
  });
});
