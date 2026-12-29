import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCommonFiles } from '#create-app/templates/commonFiles';

describe('commonFiles', () => {
  it('generates config, ci workflow, version.json, and optional deploy/agentic files', () => {
    const files = buildCommonFiles({
      appName: 'common-demo',
      framework: 'react',
      bundler: 'vite',
      deploy: 'cloudflare',
      governance: 'strict',
      agentic: 'base',
    });
    const paths = files.map((f) => f.path);
    assert.ok(paths.includes('build-once-spa.config.ts'));
    assert.ok(paths.includes('version.json'));
    assert.ok(paths.includes('.github/workflows/ci.yml'));
    assert.ok(paths.includes('.github/workflows/deploy.yml'));
    assert.ok(paths.includes('.agentic/config.json'));
  });
});
