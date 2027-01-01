import type * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import type { RuntimeConfigSigningAlgorithm } from './runtimeConfigEnums.ts';

/** Inputs for building a signed, schema-versioned runtime-config overlay JSON artifact. */
export interface CreateRuntimeConfigOverlayOptions {
  readonly environment: string;
  readonly values: Readonly<Record<string, string>>;
  readonly signingSecret: string;
  readonly issuedAt?: string;
  readonly keyId?: string;
  readonly fileName?: string;
}

/** Signed runtime configuration overlay JSON artifact emitted for CDK asset publishing. */
export interface RuntimeConfigOverlayArtifact {
  readonly schemaVersion: string;
  readonly environment: string;
  readonly issuedAt: string;
  readonly algorithm: RuntimeConfigSigningAlgorithm;
  readonly keyId?: string;
  readonly values: Readonly<Record<string, string>>;
  readonly signature: string;
  readonly sha256: string;
  readonly json: string;
}

/** Result returned by `emitRuntimeConfigOverlayArtifact`. */
export interface EmitRuntimeConfigOverlayResult {
  readonly fileName: string;
  readonly filePath: string;
  readonly artifact: RuntimeConfigOverlayArtifact;
}

/** Baseline security profile identifier. */
export type SecurityProfile = 'strict' | 'balanced' | 'relaxed';

/** Error code union for `CdkSecurityDefaultsError`. */
export type SecurityDefaultsErrorCode =
  | 'INVALID_POLICY_INPUT'
  | 'UNSAFE_HEADER_VALUE'
  | 'INVALID_CSP_DIRECTIVE'
  | 'INVALID_HSTS_MAX_AGE';

/** Structured Content-Security-Policy directive overrides for SPA distributions. */
export interface ContentSecurityPolicyDirectives {
  readonly defaultSrc?: readonly string[];
  readonly scriptSrc?: readonly string[];
  readonly styleSrc?: readonly string[];
  readonly imgSrc?: readonly string[];
  readonly fontSrc?: readonly string[];
  readonly connectSrc?: readonly string[];
  readonly frameAncestors?: readonly string[];
  readonly baseUri?: readonly string[];
  readonly formAction?: readonly string[];
  readonly objectSrc?: readonly string[];
  readonly upgradeInsecureRequests?: boolean;
}

/** Custom HTTP response header entry for CloudFront `ResponseHeadersPolicy`. */
export interface SecurityCustomHeader {
  readonly header: string;
  readonly value: string;
  readonly override?: boolean;
}

/** Configuration for `BuildOnceSpaConstruct` CloudFront security response headers. */
export interface SecurityHeadersConfig {
  readonly profile?: SecurityProfile;
  readonly hstsMaxAgeSeconds?: number;
  readonly hstsIncludeSubdomains?: boolean;
  readonly hstsPreload?: boolean;
  readonly frameOptions?: cloudfront.HeadersFrameOption;
  readonly referrerPolicy?: cloudfront.HeadersReferrerPolicy;
  readonly permissionsPolicy?: string;
  readonly contentSecurityPolicy?: string | ContentSecurityPolicyDirectives;
  readonly customHeaders?: readonly SecurityCustomHeader[];
}

/** Deterministic, schema-versioned summary of resolved CDK SPA security defaults. */
export interface ResolvedSecurityDefaultsArtifact {
  readonly schemaVersion: string;
  readonly profile: SecurityProfile;
  readonly oacRequired: true;
  readonly blockPublicAccess: 'BLOCK_ALL';
  readonly enforceSsl: true;
  readonly viewerProtocolPolicy: 'redirect-to-https';
  readonly contentSecurityPolicy: string;
  readonly hstsMaxAgeSeconds: number;
  readonly hstsIncludeSubdomains: boolean;
  readonly hstsPreload: boolean;
  readonly xContentTypeOptions: 'nosniff';
  readonly xFrameOptions: cloudfront.HeadersFrameOption;
  readonly referrerPolicy: cloudfront.HeadersReferrerPolicy;
  readonly permissionsPolicy: string;
  readonly previewRobotsTag: 'noindex, nofollow';
  readonly cacheKeyStrategy: {
    readonly asset: 'none';
    readonly html: string;
  };
  readonly customHeaders: readonly SecurityCustomHeader[];
}
