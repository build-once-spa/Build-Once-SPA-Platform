import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  checkBareSubpathRedirect,
  checkDeepLinkHtmlRewrite,
  checkPreviewTokenBootstrap,
  checkVersionManifest,
} from '../probes.ts';

describe('deploy-cli verify probes', () => {
  it('probes preview token bootstrap, bare subpath redirect, version manifest, and deep-link rewrites', async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes('preview_token=')) {
        return new Response(null, {
          status: 302,
          headers: { location: '/previews/pr-1/', 'set-cookie': 'spa_preview_token=tok; HttpOnly' },
        });
      }
      if (u.endsWith('/previews/pr-1')) {
        return new Response(null, { status: 302, headers: { location: '/previews/pr-1/' } });
      }
      if (u.endsWith('/version.json')) {
        return new Response(JSON.stringify({
          releaseId: 'sha-abcdef12',
          commitSha: 'abcdef123456',
          ref: 'main',
          builtAt: '2026-12-01T00:00:00.000Z',
        }), { status: 200 });
      }
      return new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html', 'cache-control': 'public, max-age=60' } });
    }) as typeof fetch;

    try {
      const headers: Record<string, string> = {};
      const boot = await checkPreviewTokenBootstrap({
        origin: 'https://x.com', normalizedPath: '/previews/pr-1/', targetUrl: 'https://x.com/previews/pr-1/', isSubpathMount: true, previewToken: 'tok', requestHeaders: headers,
      });
      assert.equal(boot.ok, true);
      assert.equal(headers['cookie'], 'spa_preview_token=tok');

      const redir = await checkBareSubpathRedirect({
        origin: 'https://x.com',
        normalizedPath: '/previews/pr-1/',
        requestHeaders: headers,
      });
      assert.equal(redir.ok, true);

      const ver = await checkVersionManifest({
        targetUrl: 'https://x.com/previews/pr-1/',
        expectedSha: 'abcdef1',
        requestHeaders: headers,
      });
      assert.equal(ver.check.ok, true);

      const deep = await checkDeepLinkHtmlRewrite({ deepUrl: 'https://x.com/previews/pr-1/items/1', requestHeaders: headers });
      assert.equal(deep.ok, true);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
