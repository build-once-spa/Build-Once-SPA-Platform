import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import {
  CdkSecurityDefaultsError,
  PROFILE_CSP_BASE,
  assertSafeHeaderValue,
  serializeCspDirectives,
} from './securityCspPolicy.ts';
import {
  SECURITY_DEFAULTS_ERROR_CODE,
  SECURITY_PROFILE,
  isSecurityProfile,
} from './securityProfileEnums.ts';
import type {
  ResolvedSecurityDefaultsArtifact,
  SecurityCustomHeader,
  SecurityHeadersConfig,
} from './types.ts';

/** Schema version for resolved CDK SPA security-defaults artifacts. */
export const CDK_SECURITY_DEFAULTS_SCHEMA_VERSION = '1.0.0';

const DEFAULT_HSTS_MAX_AGE_SECONDS = 63_072_000;
const DEFAULT_PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=()';
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

const normalizeCustomHeaders = (
  headers: readonly SecurityCustomHeader[] | undefined,
): readonly SecurityCustomHeader[] => {
  if (!headers) {
    return [];
  }
  return headers.map((entry, idx) => {
    const headerName = entry.header.trim();
    if (!HEADER_NAME_PATTERN.test(headerName)) {
      throw new CdkSecurityDefaultsError(
        SECURITY_DEFAULTS_ERROR_CODE.UNSAFE_HEADER_VALUE,
        `Invalid HTTP header name at customHeaders[${idx}]: "${entry.header}".`,
        `customHeaders[${idx}].header`,
      );
    }
    return {
      header: headerName,
      value: assertSafeHeaderValue(entry.value, `customHeaders[${idx}].value`),
      override: entry.override ?? true,
    };
  });
};

/**
 * Resolves and validates deterministic CDK SPA security defaults from optional user overrides.
 * Throws `CdkSecurityDefaultsError` with a stable code on invalid inputs.
 */
export const resolveSecurityDefaults = (
  config?: SecurityHeadersConfig,
  options?: { readonly canaryQueryParam?: string; readonly canaryCookieName?: string },
): ResolvedSecurityDefaultsArtifact => {
  const rawProfile = config?.profile ?? SECURITY_PROFILE.STRICT;
  if (!isSecurityProfile(rawProfile)) {
    throw new CdkSecurityDefaultsError(
      SECURITY_DEFAULTS_ERROR_CODE.INVALID_POLICY_INPUT,
      `Unsupported security profile "${String(rawProfile)}". Expected strict | balanced | relaxed.`,
      'profile',
    );
  }

  const hstsMaxAgeSeconds = config?.hstsMaxAgeSeconds ?? DEFAULT_HSTS_MAX_AGE_SECONDS;
  if (!Number.isInteger(hstsMaxAgeSeconds) || hstsMaxAgeSeconds <= 0) {
    throw new CdkSecurityDefaultsError(
      SECURITY_DEFAULTS_ERROR_CODE.INVALID_HSTS_MAX_AGE,
      'hstsMaxAgeSeconds must be a positive integer.',
      'hstsMaxAgeSeconds',
    );
  }

  const cspInput = config?.contentSecurityPolicy;
  const contentSecurityPolicy =
    typeof cspInput === 'string'
      ? assertSafeHeaderValue(cspInput, 'contentSecurityPolicy')
      : serializeCspDirectives({ ...PROFILE_CSP_BASE[rawProfile], ...cspInput }, rawProfile);

  const permissionsPolicy = assertSafeHeaderValue(
    config?.permissionsPolicy ?? DEFAULT_PERMISSIONS_POLICY,
    'permissionsPolicy',
  );

  const htmlCacheKey = options?.canaryQueryParam && options?.canaryCookieName
    ? `query:${options.canaryQueryParam}|cookie:${options.canaryCookieName}`
    : 'none';

  return {
    schemaVersion: CDK_SECURITY_DEFAULTS_SCHEMA_VERSION,
    profile: rawProfile,
    oacRequired: true,
    blockPublicAccess: 'BLOCK_ALL',
    enforceSsl: true,
    viewerProtocolPolicy: 'redirect-to-https',
    contentSecurityPolicy,
    hstsMaxAgeSeconds,
    hstsIncludeSubdomains: config?.hstsIncludeSubdomains ?? true,
    hstsPreload: config?.hstsPreload ?? false,
    xContentTypeOptions: 'nosniff',
    xFrameOptions: config?.frameOptions ?? cloudfront.HeadersFrameOption.DENY,
    referrerPolicy: config?.referrerPolicy ?? cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
    permissionsPolicy,
    previewRobotsTag: 'noindex, nofollow',
    cacheKeyStrategy: { asset: 'none', html: htmlCacheKey },
    customHeaders: normalizeCustomHeaders(config?.customHeaders),
  };
};
