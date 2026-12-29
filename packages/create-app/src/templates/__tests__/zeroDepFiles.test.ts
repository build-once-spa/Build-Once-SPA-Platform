import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildZeroDepFiles } from '#create-app/templates/zeroDepFiles';

describe('zeroDepFiles', () => {
  it('generates zero-dependency Web Component shell files', () => {
    const files = buildZeroDepFiles({
      appName: 'zero-demo',
      framework: 'zero-dep',
      bundler: 'tsc-esm',
      deploy: 'none',
      governance: 'strict',
      agentic: 'none',
    });
    const indexHtml = files.find((f) => f.path === 'index.html')?.content ?? '';
    assert.match(indexHtml, /\.\/main\.js/);
    assert.ok(files.some((f) => f.path === 'src/appShell.ts'));
  });
});
