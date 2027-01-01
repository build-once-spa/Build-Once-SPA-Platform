import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { createSpaCfnOutputs } from '../createOutputs.ts';

describe('cdk-spa-preview createOutputs', () => {
  it('registers BucketName, DistributionId, DistributionDomainName, and SiteUrl outputs', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'OutputsStack');
    const bucket = new s3.Bucket(stack, 'Bucket');
    const originBucket: s3.Bucket | s3.IBucket = bucket;
    const isOriginBucket = (b: s3.Bucket | s3.IBucket): b is s3.IBucket => typeof b.bucketArn === 'string';
    assert.ok(isOriginBucket(originBucket));
    const distribution = new cloudfront.Distribution(stack, 'Dist', {
      defaultBehavior: { origin: origins.S3BucketOrigin.withOriginAccessControl(originBucket) },
    });

    createSpaCfnOutputs(stack, { bucket, distribution, siteUrl: 'https://spa.example.com' });
    const template = Template.fromStack(stack);
    assert.ok(template);
    template.hasOutput('BucketName', {});
    template.hasOutput('DistributionId', {});
    template.hasOutput('DistributionDomainName', {});
    template.hasOutput('SiteUrl', { Value: 'https://spa.example.com' });
  });
});
