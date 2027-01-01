import * as cdk from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import type * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';
import { resolveSpaHostPolicy } from './cloud/cloudHostContract.ts';
import { createSpaArtifactBucket } from './construct/createArtifactBucket.ts';
import { createSpaCachePolicies } from './construct/createCachePolicies.ts';
import { attachDomainAliasRecords, resolveCustomDomain, type CustomDomainConfig } from './construct/createCustomDomain.ts';
import { createSpaDistributionBehaviors } from './construct/createDistributionBehaviors.ts';
import { createSpaCfnOutputs } from './construct/createOutputs.ts';
import { resolveConstructSecurityHeaders } from './construct/createSecurityHeadersPolicy.ts';
import type {
  ResolvedSecurityDefaultsArtifact,
  SecurityHeadersConfig,
} from './construct/types.ts';
import { createViewerRequestFunctionCode } from './viewerRequestSource.ts';
import type {
  CanaryRoutingConfig,
  PreviewAccessControlConfig,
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
      previewPrefix: props.previewPrefix,
      releasePrefix: props.releasePrefix,
      previewRetentionDays: props.previewRetentionDays,
      noncurrentVersionExpirationDays: props.noncurrentVersionExpirationDays,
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
          previewAccessControl: props.previewAccessControl,
          canary: props.canary,
        }),
      ),
    });

    const { assetCachePolicy, htmlEntryCachePolicy, previewNoIndexHeadersPolicy } =
      createSpaCachePolicies(this, { appName: props.appName, environment: props.environment, canary: props.canary });

    const { securityHeadersPolicy, previewHeadersPolicy, resolved } = resolveConstructSecurityHeaders(this, {
      appName: props.appName,
      environment: props.environment,
      enableSecurityHeaders: props.enableSecurityHeaders,
      securityDefaults: props.securityDefaults,
      previewNoIndexHeadersPolicy,
      canaryQueryParam: props.canary ? (props.canary.queryParamName ?? 'release') : undefined,
      canaryCookieName: props.canary ? (props.canary.cookieName ?? 'spa_release_channel') : undefined,
    });
    this.securityHeadersPolicy = securityHeadersPolicy;
    this.securityDefaults = resolved;

    const s3Origin = origins.S3BucketOrigin.withOriginAccessControl(this.bucket);
    const { hostedZone, certificate } = resolveCustomDomain(this, props.domain);

    const { defaultBehavior, additionalBehaviors } = createSpaDistributionBehaviors({
      s3Origin,
      viewerRequestFunction: this.viewerRequestFunction,
      assetCachePolicy,
      htmlEntryCachePolicy,
      previewNoIndexHeadersPolicy: previewHeadersPolicy,
      defaultResponseHeadersPolicy: this.securityHeadersPolicy,
      previewPrefix,
      additionalBehaviors: props.additionalBehaviors,
    });

    this.distribution = new cloudfront.Distribution(this, 'SpaDistribution', {
      comment: `${props.appName} (${props.environment}) Build-Once SPA Distribution`,
      defaultRootObject: 'index.html',
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      priceClass: props.priceClass ?? cloudfront.PriceClass.PRICE_CLASS_100,
      domainNames: props.domain ? [props.domain.domainName] : undefined,
      certificate,
      defaultBehavior,
      additionalBehaviors,
    });

    attachDomainAliasRecords(this, {
      domain: props.domain,
      hostedZone,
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
