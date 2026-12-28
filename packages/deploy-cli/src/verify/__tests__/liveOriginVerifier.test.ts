import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { verifyLiveOrigin } from '../liveOriginVerifier.ts';

describe('verify/liveOriginVerifier', () => {
  it('verifies matching version.json SHA and fresh HTML entrypoint headers', async () => {
    const report = await verifyLiveOrigin({
      originUrl: 'https://app.example.com/portal',
      expectedSha: 'abcdef12',
      requiredHtmlMarker: 'id="app"',
      fetchImpl: async (url) => {
        if (String(url).endsWith('/version.json')) {
          return new Response(JSON.stringify({
            releaseId: 'rel-1',
            commitSha: 'abcdef1234567890',
            ref: 'main',
            builtAt: '2026-12-27T00:00:00.000Z',
          }), { status: 200 });
        }
        return new Response('<!doctype html><html><body><div id="app"></div></body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60, must-revalidate' },
        });
      },
    });

    assert.equal(report.ok, true);
    assert.equal(report.originUrl, 'https://app.example.com/portal/');
    assert.equal(report.actualSha, 'abcdef1234567890');
    assert.equal(report.checks.length, 3);
  });

  it('fails closed on SHA mismatch and immutable/stale HTML cache-control headers', async () => {
    const report = await verifyLiveOrigin({
      originUrl: 'https://app.example.com/',
      expectedSha: '11112222',
      fetchImpl: async (url) => {
        if (String(url).endsWith('/version.json')) {
          return new Response(JSON.stringify({
            releaseId: 'rel-2',
            commitSha: '9999888877776666',
            ref: 'main',
            builtAt: '2026-12-27T00:00:00.000Z',
          }), { status: 200 });
        }
        return new Response('<!doctype html><html></html>', {
          status: 200,
          headers: { 'content-type': 'text/html', 'cache-control': 'public, max-age=31536000, immutable' },
        });
      },
    });

    assert.equal(report.ok, false);
    assert.equal(report.checks[0]?.ok, false);
    assert.equal(report.checks[2]?.ok, false);
  });
});
