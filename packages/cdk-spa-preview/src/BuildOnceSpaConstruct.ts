import * as cdk from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import type * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';
import { resolveSpaHostPolicy } from './cloud/cloudHostContract.ts';
import { createSpaArtifactBucket } from './construct/createArtifactBucket.ts';
import { createSpaCachePolicies } from './construct/createCachePolicies.ts';
import { attachDomainAliasRecords, resolveCustomDomain, type CustomDomainConfig } from './construct/createCustomDomain.ts';
import { asOriginBucket, createSpaDistributionBehaviors } from './construct/createDistributionBehaviors.ts';
import { createSpaCfnOutputs } from './construct/createOutputs.ts';
import { resolveConstructSecurityHeaders } from './construct/createSecurityHeadersPolicy.ts';
import type {
  ResolvedSecurityDefaultsArtifact,
  SecurityHeadersConfig,
} from './construct/types.ts';
import { CANARY_DEFAULTS } from './viewerRequest/canaryDefaults.ts';
import {
  createViewerRequestFunctionCode,
  type CanaryRoutingConfig,
  type PreviewAccessControlConfig,
} from './viewerRequestSource.ts';

export type { CustomDomainConfig } from './construct/createCustomDomain.ts';
/** Configuration boundary for provisioning an S3 + CloudFront build-once SPA stack. */
export interface BuildOnceSpaConstructProps {
  readonly appName: string;
  readonly environment: string;
  readonly previewPrefix?: string;
  readonly releasePrefix?: string;
  readonly previewRetentionDays?: number;
  readonly noncurrentVersionExpirationDays?: number;
  readonly removalPolicy?: cdk.RemovalPolicy;
  readonly domain?: CustomDomainConfig;
  readonly priceClass?: cloudfront.PriceClass;
  readonly previewAccessControl?: PreviewAccessControlConfig;
  readonly canary?: CanaryRoutingConfig;
  readonly securityDefaults?: SecurityHeadersConfig;
  readonly enableSecurityHeaders?: boolean;
  readonly additionalBehaviors?: Readonly<Record<string, cloudfront.BehaviorOptions>>;
}

export class BuildOnceSpaConstruct extends Construct {
  public readonly bucket: s3.Bucket;
  public readonly distribution: cloudfront.Distribution;
  public readonly viewerRequestFunction: cloudfront.Function;
  public readonly securityHeadersPolicy?: cloudfront.ResponseHeadersPolicy;
  public readonly securityDefaults: ResolvedSecurityDefaultsArtifact;
  public readonly siteUrl: string;

  constructor(scope: Construct, id: string, props: BuildOnceSpaConstructProps) {
    super(scope, id);

    const hostPolicy = resolveSpaHostPolicy({
      appName: props.appName,
      environment: props.environment,
      provider: 'aws',
      ...(props.previewPrefix === undefined ? {} : { previewPrefix: props.previewPrefix }),
      ...(props.releasePrefix === undefined ? {} : { releasePrefix: props.releasePrefix }),
      ...(props.previewRetentionDays === undefined ? {} : { previewRetentionDays: props.previewRetentionDays }),
      ...(props.noncurrentVersionExpirationDays === undefined ? {} : { noncurrentVersionExpirationDays: props.noncurrentVersionExpirationDays }),
    });

    const previewPrefix = hostPolicy.previewPrefix;
    const releasePrefix = hostPolicy.releasePrefix;
    const removalPolicy =
      props.removalPolicy ??
      (hostPolicy.retainOnDestroy ? cdk.RemovalPolicy.RETAIN : cdk.RemovalPolicy.DESTROY);

    this.bucket = createSpaArtifactBucket(this, {
      previewPrefix,
      previewRetentionDays: hostPolicy.previewRetentionDays,
      noncurrentVersionExpirationDays: hostPolicy.noncurrentVersionExpirationDays,
      removalPolicy,
    });

    this.viewerRequestFunction = new cloudfront.Function(this, 'SubpathSpaRouterFunction', {
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      comment: `${props.appName} (${props.environment}) subpath-aware SPA router, preview gate & canary controller`,
      code: cloudfront.FunctionCode.fromInline(
        createViewerRequestFunctionCode({
          subpathRoots: [previewPrefix, releasePrefix],
          previewPrefix,
          ...(props.previewAccessControl === undefined ? {} : { previewAccessControl: props.previewAccessControl }),
          ...(props.canary === undefined ? {} : { canary: props.canary }),
        }),
      ),
    });

    const { assetCachePolicy, htmlEntryCachePolicy, previewNoIndexHeadersPolicy } = createSpaCachePolicies(this, {
      appName: props.appName,
      environment: props.environment,
      ...(props.canary === undefined ? {} : { canary: props.canary }),
    });

    const { securityHeadersPolicy, previewHeadersPolicy, resolved } = resolveConstructSecurityHeaders(this, {
      appName: props.appName,
      environment: props.environment,
      ...(props.enableSecurityHeaders === undefined ? {} : { enableSecurityHeaders: props.enableSecurityHeaders }),
      ...(props.securityDefaults === undefined ? {} : { securityDefaults: props.securityDefaults }),
      previewNoIndexHeadersPolicy,
      ...(props.canary ? { canaryQueryParam: props.canary.queryParamName ?? CANARY_DEFAULTS.queryParamName } : {}),
      ...(props.canary ? { canaryCookieName: props.canary.cookieName ?? CANARY_DEFAULTS.cookieName } : {}),
    });
    if (securityHeadersPolicy !== undefined) this.securityHeadersPolicy = securityHeadersPolicy;
    this.securityDefaults = resolved;

    const s3Origin = origins.S3BucketOrigin.withOriginAccessControl(asOriginBucket(this.bucket));
    const { hostedZone, certificate } = resolveCustomDomain(this, props.domain);

    const { defaultBehavior, additionalBehaviors } = createSpaDistributionBehaviors({
      s3Origin,
      viewerRequestFunction: this.viewerRequestFunction,
      assetCachePolicy,
      htmlEntryCachePolicy,
      previewNoIndexHeadersPolicy: previewHeadersPolicy,
      ...(this.securityHeadersPolicy === undefined ? {} : { defaultResponseHeadersPolicy: this.securityHeadersPolicy }),
      previewPrefix,
      ...(props.additionalBehaviors === undefined ? {} : { additionalBehaviors: props.additionalBehaviors }),
    });

    this.distribution = new cloudfront.Distribution(this, 'SpaDistribution', {
      comment: `${props.appName} (${props.environment}) Build-Once SPA Distribution`,
      defaultRootObject: 'index.html',
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      priceClass: props.priceClass ?? cloudfront.PriceClass.PRICE_CLASS_100,
      ...(props.domain ? { domainNames: [props.domain.domainName] } : {}),
      ...(certificate === undefined ? {} : { certificate }),
      defaultBehavior,
      additionalBehaviors,
    });

    attachDomainAliasRecords(this, {
      ...(props.domain === undefined ? {} : { domain: props.domain }),
      ...(hostedZone === undefined ? {} : { hostedZone }),
      distribution: this.distribution,
    });

    this.siteUrl = props.domain
      ? `https://${props.domain.domainName}`
      : `https://${this.distribution.distributionDomainName}`;

    createSpaCfnOutputs(this, {
      bucket: this.bucket,
      distribution: this.distribution,
      siteUrl: this.siteUrl,
    });
  }
}
