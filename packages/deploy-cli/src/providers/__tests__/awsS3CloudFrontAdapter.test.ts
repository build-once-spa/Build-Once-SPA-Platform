import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createAwsS3CloudFrontAdapter } from '../awsS3CloudFrontAdapter.ts';

describe('deploy-cli providers awsS3CloudFrontAdapter', () => {
  it('plans release, preview, preview-cleanup, and rollback with CloudFront invalidations', () => {
    const adapter = createAwsS3CloudFrontAdapter();
    assert.equal(adapter.provider, 'aws-s3-cloudfront');

    const release = adapter.planRelease({
      distDir: 'dist',
      bucketName: 'spa-bucket',
      releaseId: 'v1.0.0',
      distributionId: 'E123',
      siteUrl: 'https://spa.example.com/',
    });
    assert.equal(release.operation, 'release');
    assert.equal(release.targetUrl, 'https://spa.example.com/');

    const cleanup = adapter.planPreviewCleanup({ prNumber: 9, bucketName: 'spa-bucket' });
    assert.equal(cleanup.steps.length, 1);

    const rollback = adapter.planRollback({
      targetReleaseId: 'v0.9.0',
      bucketName: 'spa-bucket',
      distributionId: 'E123',
      siteUrl: 'https://spa.example.com',
    });
    assert.equal(rollback.steps.length, 2);
    assert.throws(() => adapter.planRelease({ distDir: 'dist', releaseId: 'v1' }), /non-empty bucketName/);
  });
});
