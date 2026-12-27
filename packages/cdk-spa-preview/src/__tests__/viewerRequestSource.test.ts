import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import { createViewerRequestFunctionCode } from '../viewerRequestSource.ts';

describe('cdk-spa-preview viewerRequestSource', () => {
  it('emits valid CloudFront Functions JS 2.0 handler code for subpath and root routes', () => {
    const code = createViewerRequestFunctionCode({
      subpathRoots: ['previews', 'releases'],
      previewPrefix: 'previews',
    });
    const ctx: { handler?: (ev: unknown) => { uri?: string; statusCode?: number } } = {};
    vm.runInNewContext(`${code}\nthis.handler = handler;`, ctx);
    assert.equal(typeof ctx.handler, 'function');
    assert.equal(ctx.handler?.({ request: { uri: '/items/1', querystring: {} } }).uri, '/index.html');
    assert.equal(ctx.handler?.({ request: { uri: '/previews/pr-9', querystring: {} } }).statusCode, 302);
  });
});
