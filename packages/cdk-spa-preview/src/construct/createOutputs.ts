import * as cdk from 'aws-cdk-lib';
import type * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import type * as s3 from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';

export const createSpaCfnOutputs = (
  scope: Construct,
  {
    bucket,
    distribution,
    siteUrl,
  }: {
    bucket: s3.Bucket;
    distribution: cloudfront.Distribution;
    siteUrl: string;
  },
): void => {
  new cdk.CfnOutput(scope, 'BucketName', {
    value: bucket.bucketName,
    description: 'Private S3 bucket hosting build-once SPA artifacts and PR previews',
  });

  new cdk.CfnOutput(scope, 'DistributionId', {
    value: distribution.distributionId,
    description: 'CloudFront distribution ID for cache invalidation',
  });

  new cdk.CfnOutput(scope, 'DistributionDomainName', {
    value: distribution.distributionDomainName,
    description: 'CloudFront distribution domain name',
  });

  new cdk.CfnOutput(scope, 'SiteUrl', {
    value: siteUrl,
    description: 'Primary HTTPS endpoint for the SPA distribution',
  });
};
