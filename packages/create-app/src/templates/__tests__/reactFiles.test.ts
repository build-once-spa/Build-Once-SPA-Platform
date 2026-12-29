import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildReactFiles } from '#create-app/templates/reactFiles';

describe('reactFiles', () => {
  it('generates thin React SPA shell files', () => {
    const files = buildReactFiles({
      appName: 'react-demo',
      framework: 'react',
      bundler: 'vite',
      deploy: 'none',
      governance: 'strict',
      agentic: 'none',
    });
    const paths = files.map((f) => f.path);
    assert.ok(paths.includes('src/App.tsx'));
    assert.ok(paths.includes('src/main.tsx'));
    assert.ok(paths.includes('index.html'));
  });
});
