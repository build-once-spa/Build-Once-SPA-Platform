import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import { VIEWER_REQUEST_POLICIES_TEMPLATE } from '../accessAndCanaryTemplate.ts';
import { VIEWER_REQUEST_HANDLER_TEMPLATE } from '../handlerTemplate.ts';
import { VIEWER_REQUEST_HELPERS_TEMPLATE } from '../helpersTemplate.ts';

describe('cdk-spa-preview handlerTemplate', () => {
  it('redirects bare subpath mount, rewrites SPA deep links, and passes static assets', () => {
    const ctx: { handler?: (ev: unknown) => { uri?: string; statusCode?: number } } = {};
    const code = [
      'const SUBPATH_ROOTS = ["previews", "releases"];',
      'const PREVIEW_ACCESS = { enabled: false, previewPrefix: "previews" };',
      'const CANARY_CONFIG = { enabled: false };',
      VIEWER_REQUEST_HELPERS_TEMPLATE,
      VIEWER_REQUEST_POLICIES_TEMPLATE,
      VIEWER_REQUEST_HANDLER_TEMPLATE,
      'this.handler = handler;',
    ].join('\n');
    vm.runInNewContext(code, ctx);

    assert.equal(ctx.handler?.({ request: { uri: '/previews/pr-5', querystring: {} } }).statusCode, 302);
    assert.equal(ctx.handler?.({ request: { uri: '/previews/pr-5/users/1', querystring: {} } }).uri, '/previews/pr-5/index.html');
    assert.equal(ctx.handler?.({ request: { uri: '/assets/app.js', querystring: {} } }).uri, '/assets/app.js');
    assert.equal(ctx.handler?.({ request: { uri: '/dashboard', querystring: {} } }).uri, '/index.html');
  });
});
