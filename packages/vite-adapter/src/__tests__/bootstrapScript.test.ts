import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_RESOLVER_GLOBAL,
  assertSafeIdentifier,
  createViteRuntimeBootstrapScript,
} from '../bootstrapScript.ts';

describe('vite-adapter bootstrapScript', () => {
  it('validates JavaScript identifiers and rejects unsafe resolver names', () => {
    assert.equal(assertSafeIdentifier(DEFAULT_RESOLVER_GLOBAL), DEFAULT_RESOLVER_GLOBAL);
    assert.equal(assertSafeIdentifier('$custom_Resolver1'), '$custom_Resolver1');
    assert.throws(() => assertSafeIdentifier('123bad'), /Invalid resolverGlobalName/);
    assert.throws(() => assertSafeIdentifier('a;alert(1)'), /Invalid resolverGlobalName/);
  });

  it('serializes custom mount patterns, meta tag name, and base-tag toggle into an ES5-safe IIFE', () => {
    const script = createViteRuntimeBootstrapScript({
      resolverGlobalName: '__CUSTOM_RES__',
      mountPatterns: ['/tenant/alpha', /^\/orgs\/[^/]+/],
      defaultBasePath: '/fallback/',
      metaTagName: 'custom-base',
      injectBaseTag: false,
    });

    assert.ok(script.startsWith('(function(){'));
    assert.ok(script.includes('__CUSTOM_RES__'));
    assert.ok(script.includes('custom-base'));
    assert.ok(script.includes(JSON.stringify('/tenant/alpha')));
    assert.ok(script.includes(JSON.stringify(/^\/orgs\/[^/]+/.source)));
    assert.ok(script.includes('if (false &&'));
  });
});
