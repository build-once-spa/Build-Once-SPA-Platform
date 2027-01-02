import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  checkPackageVersionExists,
  createRegistryConfig,
  normalizeRegistryUrl,
  normalizeScope,
  renderNpmrc,
} from '../registryConfig.ts';

describe('npm-publisher registryConfig', () => {
  it('normalizes registry URLs, scopes, and renders scoped .npmrc', () => {
    assert.equal(normalizeRegistryUrl('https://npm.pkg.github.com'), 'https://npm.pkg.github.com/');
    assert.throws(() => normalizeRegistryUrl('ftp://bad.example.com'), /Unsupported npm registry protocol/);
    assert.equal(normalizeScope('openclient'), '@openclient');
    assert.equal(normalizeScope('  '), null);

    const cfg = createRegistryConfig({
      env: {
        NPM_REGISTRY_URL: 'https://verdaccio.local:4873',
        NPM_PUBLISH_SCOPE: 'openclient',
        NPM_PUBLISH_TAG: 'canary',
      },
    });
    assert.equal(cfg.registryUrl, 'https://verdaccio.local:4873/');
    assert.equal(cfg.scope, '@openclient');
    assert.equal(cfg.tag, 'canary');

    const npmrc = renderNpmrc(cfg);
    assert.ok(npmrc.includes('@openclient:registry=https://verdaccio.local:4873/'));
    assert.ok(npmrc.includes('//verdaccio.local:4873/:_authToken=${NPM_TOKEN}'));
  });

  it('checks package version existence against registry metadata', async () => {
    const registry = createRegistryConfig({ registryUrl: 'https://registry.example.com' });
    const missing = await checkPackageVersionExists({
      name: '@o/a', version: '1.0.0', registry,
      fetchImpl: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    });
    assert.deepEqual(missing, { exists: false, status: 404 });

    const present = await checkPackageVersionExists({
      name: '@o/a', version: '1.0.0', registry,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ versions: { '1.0.0': {} } }),
      }),
    });
    assert.deepEqual(present, { exists: true, status: 200 });
  });
});
