import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildBundlerFiles } from '#create-app/templates/bundlerFiles';

describe('bundlerFiles', () => {
  it('emits vite.config.ts, webpack.config.mjs, or nothing for tsc-esm', () => {
    const vite = buildBundlerFiles({
      appName: 'app',
      framework: 'react',
      bundler: 'vite',
      deploy: 'none',
      governance: 'strict',
      agentic: 'none',
    });
    assert.equal(vite[0]?.path, 'vite.config.ts');

    const webpack = buildBundlerFiles({
      appName: 'app',
      framework: 'vue',
      bundler: 'webpack',
      deploy: 'none',
      governance: 'strict',
      agentic: 'none',
    });
    assert.equal(webpack[0]?.path, 'webpack.config.mjs');

    const tsc = buildBundlerFiles({
      appName: 'app',
      framework: 'zero-dep',
      bundler: 'tsc-esm',
      deploy: 'none',
      governance: 'strict',
      agentic: 'none',
    });
    assert.equal(tsc.length, 0);
  });
});
