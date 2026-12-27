import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { compileEdgeHandler } from '../edgeRuntime.ts';

describe('tools/local-edge-server edgeRuntime', () => {
  it('compiles CloudFront viewer-request handler and rewrites SPA deep links', () => {
    const handler = compileEdgeHandler({
      subpathRoots: ['previews', 'releases'],
      previewPrefix: 'previews',
    });

    const res = handler({
      viewer: { ip: '127.0.0.1' },
      request: {
        method: 'GET',
        uri: '/previews/pr-142/items/99',
        querystring: {},
        headers: {},
        cookies: {},
      },
    });
    assert.equal(res.uri, '/previews/pr-142/index.html');
  });
});
