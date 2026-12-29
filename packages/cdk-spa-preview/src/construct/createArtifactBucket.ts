import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';

export const createSpaArtifactBucket = (
  scope: Construct,
  {
    previewPrefix,
    previewRetentionDays,
    noncurrentVersionExpirationDays,
    removalPolicy,
  }: {
    previewPrefix: string;
    previewRetentionDays: number;
    noncurrentVersionExpirationDays: number;
    removalPolicy: cdk.RemovalPolicy;
  },
): s3.Bucket => {
  return new s3.Bucket(scope, 'SpaArtifactsBucket', {
    blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
    encryption: s3.BucketEncryption.S3_MANAGED,
    enforceSSL: true,
    versioned: true,
    removalPolicy,
    autoDeleteObjects: removalPolicy === cdk.RemovalPolicy.DESTROY,
    lifecycleRules: [
      {
        id: 'ExpireEphemeralPrPreviews',
        prefix: `${previewPrefix}/`,
        expiration: cdk.Duration.days(previewRetentionDays),
        noncurrentVersionExpiration: cdk.Duration.days(previewRetentionDays),
        abortIncompleteMultipartUploadAfter: cdk.Duration.days(1),
      },
      {
        id: 'ExpireOldNoncurrentVersions',
        noncurrentVersionExpiration: cdk.Duration.days(
          noncurrentVersionExpirationDays,
        ),
        abortIncompleteMultipartUploadAfter: cdk.Duration.days(1),
      },
      {
        id: 'CleanupExpiredDeleteMarkers',
        expiredObjectDeleteMarker: true,
      },
    ],
  });
};
