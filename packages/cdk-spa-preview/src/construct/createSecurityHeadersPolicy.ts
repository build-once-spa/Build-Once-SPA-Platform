import * as cdk from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import type { Construct } from 'constructs';
import { resolveSecurityDefaults } from './resolveSecurityDefaults.ts';
import type {
  ResolvedSecurityDefaultsArtifact,
  SecurityHeadersConfig,
} from './types.ts';

/** Inputs for provisioning a CloudFront `ResponseHeadersPolicy` with SPA security defaults. */
export interface CreateSecurityResponseHeadersPolicyOptions {
  readonly id?: string;
  readonly appName: string;
  readonly environment: string;
  readonly securityDefaults?: SecurityHeadersConfig;
  readonly noIndex?: boolean;
  readonly canaryQueryParam?: string;
  readonly canaryCookieName?: string;
}

/** Creates a CloudFront `ResponseHeadersPolicy` enforcing CSP, HSTS, XCTO, XFO, Referrer-Policy, and Permissions-Policy. */
export const createSecurityResponseHeadersPolicy = (
  scope: Construct,
  options: CreateSecurityResponseHeadersPolicyOptions,
): {
  readonly policy: cloudfront.ResponseHeadersPolicy;
  readonly resolved: ResolvedSecurityDefaultsArtifact;
} => {
  const resolved = resolveSecurityDefaults(options.securityDefaults, {
    ...(options.canaryQueryParam === undefined ? {} : { canaryQueryParam: options.canaryQueryParam }),
    ...(options.canaryCookieName === undefined ? {} : { canaryCookieName: options.canaryCookieName }),
  });

  const customHeaders: cloudfront.ResponseCustomHeader[] = [
    {
      header: 'Permissions-Policy',
      value: resolved.permissionsPolicy,
      override: true,
    },
    ...resolved.customHeaders.map((entry) => ({
      header: entry.header,
      value: entry.value,
      override: entry.override ?? true,
    })),
  ];

  if (options.noIndex) {
    customHeaders.push({
      header: 'X-Robots-Tag',
      value: resolved.previewRobotsTag,
      override: true,
    });
  }

  const policy = new cloudfront.ResponseHeadersPolicy(
    scope,
    options.id ?? 'SpaSecurityHeadersPolicy',
    {
      comment: `SPA security defaults (${resolved.profile}) for ${options.appName}-${options.environment}`,
      securityHeadersBehavior: {
        contentSecurityPolicy: {
          contentSecurityPolicy: resolved.contentSecurityPolicy,
          override: true,
        },
        strictTransportSecurity: {
          accessControlMaxAge: cdk.Duration.seconds(resolved.hstsMaxAgeSeconds),
          includeSubdomains: resolved.hstsIncludeSubdomains,
          preload: resolved.hstsPreload,
          override: true,
        },
        contentTypeOptions: {
          override: true,
        },
        frameOptions: {
          frameOption: resolved.xFrameOptions,
          override: true,
        },
        referrerPolicy: {
          referrerPolicy: resolved.referrerPolicy,
          override: true,
        },
      },
      customHeadersBehavior: {
        customHeaders,
      },
    },
  );

  return { policy, resolved };
};

/** Resolves default and preview CloudFront `ResponseHeadersPolicy` bindings for `BuildOnceSpaConstruct`. */
export const resolveConstructSecurityHeaders = (
  scope: Construct,
  options: {
    readonly appName: string;
    readonly environment: string;
    readonly enableSecurityHeaders?: boolean;
    readonly securityDefaults?: SecurityHeadersConfig;
    readonly previewNoIndexHeadersPolicy: cloudfront.ResponseHeadersPolicy;
    readonly canaryQueryParam?: string;
    readonly canaryCookieName?: string;
  },
): {
  readonly securityHeadersPolicy?: cloudfront.ResponseHeadersPolicy;
  readonly previewHeadersPolicy: cloudfront.ResponseHeadersPolicy;
  readonly resolved: ResolvedSecurityDefaultsArtifact;
} => {
  if (options.enableSecurityHeaders === false) {
    return {
      previewHeadersPolicy: options.previewNoIndexHeadersPolicy,
      resolved: resolveSecurityDefaults(options.securityDefaults, {
        ...(options.canaryQueryParam === undefined ? {} : { canaryQueryParam: options.canaryQueryParam }),
        ...(options.canaryCookieName === undefined ? {} : { canaryCookieName: options.canaryCookieName }),
      }),
    };
  }

  const defaultHeaders = createSecurityResponseHeadersPolicy(scope, {
    id: 'SpaSecurityHeadersPolicy',
    appName: options.appName,
    environment: options.environment,
    ...(options.securityDefaults === undefined ? {} : { securityDefaults: options.securityDefaults }),
    ...(options.canaryQueryParam === undefined ? {} : { canaryQueryParam: options.canaryQueryParam }),
    ...(options.canaryCookieName === undefined ? {} : { canaryCookieName: options.canaryCookieName }),
  });
  const previewHeaders = createSecurityResponseHeadersPolicy(scope, {
    id: 'PreviewSecurityHeadersPolicy',
    appName: options.appName,
    environment: options.environment,
    ...(options.securityDefaults === undefined ? {} : { securityDefaults: options.securityDefaults }),
    noIndex: true,
    ...(options.canaryQueryParam === undefined ? {} : { canaryQueryParam: options.canaryQueryParam }),
    ...(options.canaryCookieName === undefined ? {} : { canaryCookieName: options.canaryCookieName }),
  });

  return {
    securityHeadersPolicy: defaultHeaders.policy,
    previewHeadersPolicy: previewHeaders.policy,
    resolved: defaultHeaders.resolved,
  };
};
