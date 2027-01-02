import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDeployPlan, executeDeployPlan } from '../deployPlan.ts';

describe('deploy-cli deployPlan', () => {
  it('builds preview and release S3/CloudFront plans with CloudFront invalidations and dry-run execution', () => {
    const preview = buildDeployPlan({
      mode: 'preview',
      distDir: 'dist/',
      bucketName: 'my-bucket',
      prNumber: 14,
      distributionId: 'E123',
      siteUrl: 'https://spa.example.com/',
    });
    assert.equal(preview.targetUrl, 'https://spa.example.com/previews/pr-14/');
    assert.equal(preview.manifestUrl, 'https://spa.example.com/previews/pr-14/version.json');
    assert.equal(preview.steps.length, 4);

    const release = buildDeployPlan({
      mode: 'release',
      distDir: 'dist',
      bucketName: 'my-bucket',
      releaseId: 'v1.2.3',
    });
    assert.deepEqual(release.invalidationPaths, ['/index.html', '/version.json']);
    executeDeployPlan(release, { dryRun: true });
    assert.throws(() => buildDeployPlan({
      mode: 'preview',
      distDir: 'dist',
      bucketName: ' ',
      prNumber: 1,
    }), /bucketName/);
  });
});
