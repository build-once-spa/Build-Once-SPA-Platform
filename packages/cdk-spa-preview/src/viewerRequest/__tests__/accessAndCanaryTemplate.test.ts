import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import { VIEWER_REQUEST_POLICIES_TEMPLATE } from '../accessAndCanaryTemplate.ts';
import { VIEWER_REQUEST_HELPERS_TEMPLATE } from '../helpersTemplate.ts';

describe('cdk-spa-preview accessAndCanaryTemplate', () => {
  it('enforces preview access gate and evaluates canary overrides deterministically', () => {
    const ctx: {
      checkPreviewAccess?: (ev: unknown, req: unknown, uri: string) => { statusCode?: number } | null;
      shouldRouteToCanary?: (ev: unknown, req: unknown) => boolean;
    } = {};
    const prelude = [
      'const PREVIEW_ACCESS = { enabled: true, previewPrefix: "previews", allowedTokens: ["tok"], allowedIps: ["10.0.0.1"], headerName: "x-preview-token", cookieName: "spa_preview_token", queryParamName: "preview_token" };',
      'const CANARY_CONFIG = { enabled: true, releasePath: "/releases/v2", rolloutPercentage: 0, cookieName: "spa_release_channel", queryParamName: "release" };',
      VIEWER_REQUEST_HELPERS_TEMPLATE,
      VIEWER_REQUEST_POLICIES_TEMPLATE,
      'this.checkPreviewAccess = checkPreviewAccess; this.shouldRouteToCanary = shouldRouteToCanary;',
    ].join('\n');
    vm.runInNewContext(prelude, ctx);

    const denied = ctx.checkPreviewAccess?.({ viewer: { ip: '1.2.3.4' } }, {
      headers: {},
      cookies: {},
      querystring: {},
    }, '/previews/pr-1/');
    assert.equal(denied?.statusCode, 403);
    assert.equal(ctx.checkPreviewAccess?.({ viewer: { ip: '10.0.0.1' } }, {
      headers: {},
      cookies: {},
      querystring: {},
    }, '/previews/pr-1/'), null);
    assert.equal(ctx.shouldRouteToCanary?.({ viewer: {} }, {
      headers: {},
      cookies: {},
      querystring: { release: { value: 'canary' } },
    }), true);
    assert.equal(ctx.shouldRouteToCanary?.({ viewer: {} }, {
      headers: {},
      cookies: {},
      querystring: {},
    }), false);
  });
});
