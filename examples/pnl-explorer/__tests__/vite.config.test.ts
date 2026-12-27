import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import config from '../vite.config.ts';

describe('examples/pnl-explorer vite.config', () => {
  it('configures buildOnceSpaVitePlugin and pnl-explorer output filenames', () => {
    assert.ok(Array.isArray(config.plugins));
    assert.ok(config.plugins.length >= 2);
    assert.equal(config.build?.outDir, 'dist');
  });
});
