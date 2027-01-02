import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildPreviewSteps } from '../previewPlan.ts';

describe('deploy-cli deploy previewPlan', () => {
  it('generates PR preview upload steps and invalidation paths and rejects invalid prNumber', () => {
    assert.throws(() => buildPreviewSteps({
      distDir: 'dist',
      bucket: 'b',
      previewPrefix: 'previews',
      prNumber: 0,
    }), /positive integer/);
    const plan = buildPreviewSteps({
      distDir: 'dist',
      bucket: 'spa-bucket',
      previewPrefix: 'previews',
      prNumber: 25,
      cleanSiteUrl: 'https://spa.example.com',
    });
    assert.equal(plan.steps.length, 3);
    assert.equal(plan.targetUrl, 'https://spa.example.com/previews/pr-25/');
    assert.deepEqual(plan.invalidationPaths, ['/previews/pr-25/index.html', '/previews/pr-25/version.json']);
  });
});
