import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  routeBuildOnceEdgeRequest,
  type CloudflareEdgeEnv,
} from '@build-once-spa/example-cloudflare-terraform';

function createMemoryEnv(previewToken?: string): CloudflareEdgeEnv {
  const objects = new Map<string, { body: string; contentType: string }>([
    ['index.html', { body: '<html>root</html>', contentType: 'text/html; charset=utf-8' }],
    ['assets/app.abc12345.js', { body: 'console.log("ok")', contentType: 'application/javascript' }],
    ['previews/pr-42/index.html', { body: '<html>pr-42</html>', contentType: 'text/html; charset=utf-8' }],
    ['previews/pr-42/version.json', { body: '{"commitSha":"abc"}', contentType: 'application/json' }],
  ]);

  return {
    ...(previewToken !== undefined ? { PREVIEW_TOKEN: previewToken } : {}),
    SPA_BUCKET: {
      async get(key) {
        const hit = objects.get(key);
        return hit ? { body: hit.body, httpMetadata: { contentType: hit.contentType } } : null;
      },
    },
  };
}

function makeReq(url: string, cookie = ''): { url: string; headers: { get(n: string): string | null } } {
  return {
    url,
    headers: {
      get(name: string) {
        return name.toLowerCase() === 'cookie' && cookie ? cookie : null;
      },
    },
  };
}

describe('Cloudflare Workers RFC-002 Multi-Cloud Edge Parity Adapter', () => {
  it('should normalize bare preview subpaths, enforce 403 gate, bootstrap HttpOnly cookie, and apply X-Robots-Tag', async () => {
    const env = createMemoryEnv('secret-qa-token');

    const redirect = await routeBuildOnceEdgeRequest(makeReq('https://app.example.com/previews/pr-42'), env);
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers['location'], '/previews/pr-42/');

    const blocked = await routeBuildOnceEdgeRequest(makeReq('https://app.example.com/previews/pr-42/'), env);
    assert.equal(blocked.status, 403);
    assert.equal(blocked.headers['cache-control'], 'no-store');
    assert.equal(blocked.headers['x-robots-tag'], 'noindex, nofollow');

    const bootstrap = await routeBuildOnceEdgeRequest(
      makeReq('https://app.example.com/previews/pr-42/items/9?preview_token=secret-qa-token'),
      env,
    );
    assert.equal(bootstrap.status, 302);
    assert.equal(bootstrap.headers['location'], '/previews/pr-42/items/9');
    assert.ok(bootstrap.headers['set-cookie']?.includes('HttpOnly; Secure; SameSite=Lax'));

    const allowed = await routeBuildOnceEdgeRequest(
      makeReq('https://app.example.com/previews/pr-42/items/9', 'spa_preview_token=secret-qa-token'),
      env,
    );
    assert.equal(allowed.status, 200);
    assert.equal(allowed.body, '<html>pr-42</html>');
    assert.equal(allowed.headers['x-robots-tag'], 'noindex, nofollow');
    assert.equal(allowed.headers['cache-control'], 'public, max-age=60, must-revalidate');
  });

  it('should serve immutable hashed assets, return clean 404 for missing static assets, and keep version.json revalidated', async () => {
    const env = createMemoryEnv('secret-qa-token');

    const jsRes = await routeBuildOnceEdgeRequest(makeReq('https://app.example.com/assets/app.abc12345.js'), env);
    assert.equal(jsRes.status, 200);
    assert.equal(jsRes.headers['cache-control'], 'public, max-age=31536000, immutable');

    const verRes = await routeBuildOnceEdgeRequest(
      makeReq('https://app.example.com/previews/pr-42/version.json', 'spa_preview_token=secret-qa-token'),
      env,
    );
    assert.equal(verRes.status, 200);
    assert.equal(verRes.headers['cache-control'], 'public, max-age=60, must-revalidate');

    const missing = await routeBuildOnceEdgeRequest(makeReq('https://app.example.com/assets/missing.js'), env);
    assert.equal(missing.status, 404);
  });
});
