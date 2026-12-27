import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { VERIFY_PLATFORMS, verifyLiveDeployment } from '../verifyDeployment.ts';

describe('deploy-cli verifyDeployment', () => {
  it('exposes supported platforms and verifies live root deployment with mocked fetch', async () => {
    assert.ok(VERIFY_PLATFORMS.includes('cloudfront'));
    assert.ok(VERIFY_PLATFORMS.includes('firebase-hosting'));

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string | URL | Request) => {
      const u = String(url);
      if (u.endsWith('/version.json')) {
        return new Response(JSON.stringify({
          releaseId: 'sha-abcdef12',
          commitSha: 'abcdef123456',
          ref: 'main',
          builtAt: '2026-12-01T00:00:00.000Z',
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'content-type': 'text/html', 'cache-control': 'public, max-age=60' },
      });
    }) as typeof fetch;

    try {
      const report = await verifyLiveDeployment({
        url: 'https://spa.example.com',
        expectedSha: 'abcdef1',
      });
      assert.equal(report.ok, true);
      assert.equal(report.manifest?.commitSha, 'abcdef123456');
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
