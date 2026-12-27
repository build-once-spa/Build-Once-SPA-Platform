import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkVersionManifestWithRetry } from '../manifestRetry.ts';

describe('deploy-cli verify manifestRetry', () => {
  it('retries transient 503 responses until valid version.json succeeds', async () => {
    const origFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) return new Response('retry', { status: 503 });
      return new Response(JSON.stringify({
        releaseId: 'sha-abcdef12',
        commitSha: 'abcdef123456',
        ref: 'main',
        builtAt: '2026-12-01T00:00:00.000Z',
      }), { status: 200 });
    }) as typeof fetch;

    try {
      const outcome = await checkVersionManifestWithRetry({
        targetUrl: 'https://spa.example.com/',
        expectedSha: 'abcdef1',
        requestHeaders: {},
        retryAttempts: 3,
        retryDelayMs: 0,
      });
      assert.equal(outcome.check.ok, true);
      assert.match(outcome.check.detail, /attempt 2\/3/);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
