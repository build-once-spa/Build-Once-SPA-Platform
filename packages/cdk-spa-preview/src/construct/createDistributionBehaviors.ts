import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import type * as s3 from 'aws-cdk-lib/aws-s3';

const isOriginBucket = (bucket: s3.Bucket | s3.IBucket): bucket is s3.IBucket =>
  typeof bucket.bucketArn === 'string';

/** Narrows an S3 `Bucket` construct to `IBucket` for CloudFront origin binding under `exactOptionalPropertyTypes`. */
export const asOriginBucket = (bucket: s3.Bucket | s3.IBucket): s3.IBucket => {
  if (isOriginBucket(bucket)) return bucket;
  throw new Error('Expected valid S3 IBucket instance');
};

/** Inputs for building CloudFront distribution default and subpath SPA cache behaviors. */
export interface SpaDistributionBehaviorOptions {
  readonly s3Origin: cloudfront.IOrigin;
  readonly viewerRequestFunction: cloudfront.Function;
  readonly assetCachePolicy: cloudfront.CachePolicy;
  readonly htmlEntryCachePolicy: cloudfront.CachePolicy;
  readonly previewNoIndexHeadersPolicy: cloudfront.ResponseHeadersPolicy;
  readonly defaultResponseHeadersPolicy?: cloudfront.ResponseHeadersPolicy;
  readonly previewPrefix: string;
  readonly additionalBehaviors?: Readonly<Record<string, cloudfront.BehaviorOptions>>;
}

/** Builds default and subpath-aware CloudFront behaviors for immutable assets, HTML entrypoints, and previews. */
export const createSpaDistributionBehaviors = (options: SpaDistributionBehaviorOptions): {
  readonly defaultBehavior: cloudfront.BehaviorOptions;
  readonly additionalBehaviors: Record<string, cloudfront.BehaviorOptions>;
} => {
  const viewerRequestAssociation: cloudfront.FunctionAssociation = {
    function: options.viewerRequestFunction,
    eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
  };

  const htmlBehavior: cloudfront.BehaviorOptions = {
    origin: options.s3Origin,
    viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
    allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
    cachePolicy: options.htmlEntryCachePolicy,
    ...(options.defaultResponseHeadersPolicy
      ? { responseHeadersPolicy: options.defaultResponseHeadersPolicy }
      : {}),
    compress: true,
    functionAssociations: [viewerRequestAssociation],
  };

  const previewHtmlBehavior: cloudfront.BehaviorOptions = {
    ...htmlBehavior,
    responseHeadersPolicy: options.previewNoIndexHeadersPolicy,
  };

  const previewAssetBehavior: cloudfront.BehaviorOptions = {
    origin: options.s3Origin,
    viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
    allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
    cachePolicy: options.assetCachePolicy,
    responseHeadersPolicy: options.previewNoIndexHeadersPolicy,
    compress: true,
    functionAssociations: [viewerRequestAssociation],
  };

  return {
    defaultBehavior: {
      origin: options.s3Origin,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
      cachePolicy: options.assetCachePolicy,
      ...(options.defaultResponseHeadersPolicy
        ? { responseHeadersPolicy: options.defaultResponseHeadersPolicy }
        : {}),
      compress: true,
      functionAssociations: [viewerRequestAssociation],
    },
    additionalBehaviors: {
      'index.html': htmlBehavior,
      '*/index.html': htmlBehavior,
      'version.json': htmlBehavior,
      '*/version.json': htmlBehavior,
      [`${options.previewPrefix}/*/index.html`]: previewHtmlBehavior,
      [`${options.previewPrefix}/*/version.json`]: previewHtmlBehavior,
      [`${options.previewPrefix}/*`]: previewAssetBehavior,
      ...(options.additionalBehaviors ?? {}),
    },
  };
};
