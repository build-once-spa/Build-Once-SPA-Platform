import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import { VIEWER_REQUEST_HELPERS_TEMPLATE } from '../helpersTemplate.ts';

describe('cdk-spa-preview helpersTemplate', () => {
  it('detects file extensions, formats query strings, and hashes seeds deterministically', () => {
    const ctx: {
      hasFileExtension?: (p: string) => boolean;
      buildQueryString?: (qs: Record<string, unknown>, omit?: string) => string;
      fnv1aBucket?: (s: string) => number;
    } = {};
    vm.runInNewContext(
      `${VIEWER_REQUEST_HELPERS_TEMPLATE}\nthis.hasFileExtension = hasFileExtension; this.buildQueryString = buildQueryString; this.fnv1aBucket = fnv1aBucket;`,
      ctx,
    );

    assert.equal(ctx.hasFileExtension?.('/assets/main.js'), true);
    assert.equal(ctx.hasFileExtension?.('/v1.0/items'), false);
    assert.equal(ctx.buildQueryString?.({ preview_token: { value: 'abc' }, tab: { value: 'home' } }, 'preview_token'), '?tab=home');
    const bucket = ctx.fnv1aBucket?.('203.0.113.10') ?? -1;
    assert.ok(bucket >= 0 && bucket < 100);
    assert.equal(bucket, ctx.fnv1aBucket?.('203.0.113.10'));
  });
});
