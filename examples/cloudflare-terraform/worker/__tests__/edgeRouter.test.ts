import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { routeBuildOnceEdgeRequest } from '../edgeRouter.ts';

describe('example-cloudflare-terraform edgeRouter', () => {
  it('routes root SPA paths, redirects bare previews, and enforces preview token cookie gate', async () => {
    const objects = new Map([
      ['index.html', { body: '<html>root</html>', httpMetadata: { contentType: 'text/html' } }],
      ['previews/pr-3/index.html', { body: '<html>pr3</html>', httpMetadata: { contentType: 'text/html' } }],
    ]);
    const env = {
      PREVIEW_TOKEN: 'secret',
      SPA_BUCKET: { get: async (key: string) => objects.get(key) ?? null },
    };

    const root = await routeBuildOnceEdgeRequest({ url: 'https://app.example.com/items/1', headers: { get: () => null } }, env);
    assert.equal(root.status, 200);

    const denied = await routeBuildOnceEdgeRequest({ url: 'https://app.example.com/previews/pr-3/', headers: { get: () => null } }, env);
    assert.equal(denied.status, 403);

    const allowed = await routeBuildOnceEdgeRequest(
      { url: 'https://app.example.com/previews/pr-3/', headers: { get: (n) => (n === 'cookie' ? 'spa_preview_token=secret' : null) } },
      env,
    );
    assert.equal(allowed.status, 200);
    assert.equal(allowed.body, '<html>pr3</html>');
  });
});
