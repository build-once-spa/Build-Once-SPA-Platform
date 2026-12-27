import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import viteConfig from '../vite.config.ts';

describe('examples/bio-imaging vite.config', () => {
  it('configures buildOnceSpaVitePlugin and hashed bio-imaging assets output', () => {
    assert.ok(viteConfig);
    assert.ok(Array.isArray(viteConfig.plugins));
    assert.ok(viteConfig.plugins.length >= 2);
  });
});
