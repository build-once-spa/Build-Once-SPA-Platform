import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { createSpaCachePolicies } from '../createCachePolicies.ts';
import { createSpaDistributionBehaviors } from '../createDistributionBehaviors.ts';

describe('cdk-spa-preview createDistributionBehaviors', () => {
  it('builds default immutable behavior plus HTML, version.json, and preview noindex behaviors', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'BehaviorStack');
    const bucket: s3.Bucket | s3.IBucket = new s3.Bucket(stack, 'Bucket');
    const isOriginBucket = (b: s3.Bucket | s3.IBucket): b is s3.IBucket => typeof b.bucketArn === 'string';
    assert.ok(isOriginBucket(bucket));
    const s3Origin = origins.S3BucketOrigin.withOriginAccessControl(bucket);
    const viewerRequestFunction = new cloudfront.Function(stack, 'Fn', {
      code: cloudfront.FunctionCode.fromInline('function handler(e){return e.request;}'),
    });
    const { assetCachePolicy, htmlEntryCachePolicy, previewNoIndexHeadersPolicy } = createSpaCachePolicies(stack, {
      appName: 'app',
      environment: 'dev',
    });

    const result = createSpaDistributionBehaviors({
      s3Origin,
      viewerRequestFunction,
      assetCachePolicy,
      htmlEntryCachePolicy,
      previewNoIndexHeadersPolicy,
      previewPrefix: 'previews',
    });

    assert.ok(result.defaultBehavior);
    assert.ok(result.additionalBehaviors['index.html']);
    assert.ok(result.additionalBehaviors['*/version.json']);
    assert.ok(result.additionalBehaviors['previews/*/index.html']);
    assert.ok(result.additionalBehaviors['previews/*']);
  });
});
