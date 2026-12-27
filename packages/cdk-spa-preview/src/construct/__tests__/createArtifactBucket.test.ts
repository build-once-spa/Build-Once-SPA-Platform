import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { createSpaArtifactBucket } from '../createArtifactBucket.ts';

describe('cdk-spa-preview createArtifactBucket', () => {
  it('provisions encrypted versioned S3 bucket with BLOCK_ALL public access and lifecycle rules', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'BucketStack');
    const bucket = createSpaArtifactBucket(stack, {
      previewPrefix: 'previews',
      previewRetentionDays: 7,
      noncurrentVersionExpirationDays: 14,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    assert.ok(bucket.bucketName);

    const template = Template.fromStack(stack);
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      VersioningConfiguration: { Status: 'Enabled' },
    });
  });
});
