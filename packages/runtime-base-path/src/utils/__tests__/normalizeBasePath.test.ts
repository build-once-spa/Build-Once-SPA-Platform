import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  normalizeBasePath,
  stripBasePath,
  toPublicPath,
  toRouterBasename,
} from '../normalizeBasePath.ts';

describe('runtime-base-path normalizeBasePath', () => {
  it('normalizes slashes, resolves dot segments, and rejects external or protocol-relative URLs', () => {
    assert.equal(normalizeBasePath(undefined), '/');
    assert.equal(normalizeBasePath('previews//pr-42/'), '/previews/pr-42');
    assert.equal(normalizeBasePath('/a/b/../c/?q=1#hash'), '/a/c');
    assert.equal(normalizeBasePath('https://evil.example/x'), '/');
    assert.equal(normalizeBasePath('//evil.example/x'), '/');
  });

  it('converts normalized base paths into publicPath, routerBasename, and stripped routes', () => {
    assert.equal(toPublicPath('/previews/pr-42'), '/previews/pr-42/');
    assert.equal(toPublicPath('/previews/pr-42', { packagedApp: true }), './');
    assert.equal(toRouterBasename('/'), '');
    assert.equal(toRouterBasename('/previews/pr-42'), '/previews/pr-42');
    assert.equal(stripBasePath('/previews/pr-42/items/9', '/previews/pr-42'), '/items/9');
    assert.equal(stripBasePath('/previews/pr-42', '/previews/pr-42'), '/');
    assert.equal(stripBasePath('/other/path', '/previews/pr-42'), '/other/path');
  });
});
