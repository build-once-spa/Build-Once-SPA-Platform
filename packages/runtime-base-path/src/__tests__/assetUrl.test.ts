import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isExternalUrl,
  resolveAppRedirectUrl,
  resolveStaticAssetUrl,
} from '../assetUrl.ts';

describe('runtime-base-path assetUrl', () => {
  it('detects external schemes and protocol-relative URLs', () => {
    assert.equal(isExternalUrl('https://cdn.example.com/a.js'), true);
    assert.equal(isExternalUrl('data:image/png;base64,abc'), true);
    assert.equal(isExternalUrl('//cdn.example.com/a.js'), true);
    assert.equal(isExternalUrl('/assets/app.js'), false);
  });

  it('resolves static assets idempotently for subpaths, empty paths, and packaged TV protocols', () => {
    assert.equal(resolveStaticAssetUrl('assets/logo.svg', { basePath: '/previews/pr-7' }), '/previews/pr-7/assets/logo.svg');
    assert.equal(resolveStaticAssetUrl('/previews/pr-7/assets/logo.svg?v=2#top', { basePath: '/previews/pr-7' }), '/previews/pr-7/assets/logo.svg?v=2#top');
    assert.equal(resolveStaticAssetUrl('', { basePath: '/previews/pr-7' }), '/previews/pr-7');
    assert.equal(resolveStaticAssetUrl('/assets/app.js?v=1', { protocol: 'file:' }), './assets/app.js?v=1');
    assert.equal(resolveStaticAssetUrl('', { protocol: 'file:' }), './');
    assert.equal(resolveStaticAssetUrl('https://cdn.example.com/x.js', { basePath: '/previews/pr-7' }), 'https://cdn.example.com/x.js');
  });

  it('builds app redirect URLs for hosted subpaths, packaged hash routes, and explicit origins', () => {
    assert.equal(resolveAppRedirectUrl('/login?next=/app', { basePath: '/releases/v1' }), '/releases/v1/login?next=/app');
    assert.equal(resolveAppRedirectUrl('/login?next=/app', { protocol: 'file:' }), '#/login?next=/app');
    assert.equal(resolveAppRedirectUrl('/login', {
      protocol: 'file:',
      origin: 'https://auth.example.com/',
      basePath: '/app',
    }), 'https://auth.example.com/app/login');
    assert.equal(resolveAppRedirectUrl('https://sso.example.com/auth'), 'https://sso.example.com/auth');
  });
});
