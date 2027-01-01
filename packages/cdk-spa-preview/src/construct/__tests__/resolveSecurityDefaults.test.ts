import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import {
  CDK_SECURITY_DEFAULTS_SCHEMA_VERSION,
  resolveSecurityDefaults,
} from '../resolveSecurityDefaults.ts';
import { CdkSecurityDefaultsError } from '../securityCspPolicy.ts';
import {
  SECURITY_DEFAULTS_ERROR_CODE,
  SECURITY_PROFILE,
  isSecurityDefaultsErrorCode,
  isSecurityProfile,
} from '../securityProfileEnums.ts';

describe('cdk-spa-preview resolveSecurityDefaults', () => {
  it('resolves deterministic strict security defaults with schemaVersion', () => {
    const first = resolveSecurityDefaults(undefined, {
      canaryQueryParam: 'release',
      canaryCookieName: 'spa_release_channel',
    });
    const second = resolveSecurityDefaults(undefined, {
      canaryQueryParam: 'release',
      canaryCookieName: 'spa_release_channel',
    });

    assert.deepEqual(first, second);
    assert.equal(first.schemaVersion, CDK_SECURITY_DEFAULTS_SCHEMA_VERSION);
    assert.equal(first.profile, SECURITY_PROFILE.STRICT);
    assert.equal(first.oacRequired, true);
    assert.equal(first.blockPublicAccess, 'BLOCK_ALL');
    assert.equal(first.enforceSsl, true);
    assert.equal(first.viewerProtocolPolicy, 'redirect-to-https');
    assert.equal(first.hstsMaxAgeSeconds, 63_072_000);
    assert.equal(first.hstsIncludeSubdomains, true);
    assert.equal(first.xContentTypeOptions, 'nosniff');
    assert.equal(first.xFrameOptions, cloudfront.HeadersFrameOption.DENY);
    assert.equal(
      first.referrerPolicy,
      cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
    );
    assert.match(first.contentSecurityPolicy, /default-src 'self'/);
    assert.match(first.contentSecurityPolicy, /frame-ancestors 'none'/);
    assert.equal(first.cacheKeyStrategy.html, 'query:release|cookie:spa_release_channel');
  });

  it('supports balanced and relaxed profiles and custom headers', () => {
    const balanced = resolveSecurityDefaults({
      profile: SECURITY_PROFILE.BALANCED,
      customHeaders: [{ header: 'Cross-Origin-Opener-Policy', value: 'same-origin' }],
    });
    assert.match(balanced.contentSecurityPolicy, /style-src 'self' 'unsafe-inline'/);
    assert.equal(balanced.customHeaders[0]?.header, 'Cross-Origin-Opener-Policy');
    assert.equal(isSecurityProfile('balanced'), true);
    assert.equal(isSecurityProfile('unknown'), false);
    assert.equal(isSecurityDefaultsErrorCode(SECURITY_DEFAULTS_ERROR_CODE.UNSAFE_HEADER_VALUE), true);
  });

  it('fails closed with typed CdkSecurityDefaultsError on invalid inputs', () => {
    assert.throws(
      () => resolveSecurityDefaults({ hstsMaxAgeSeconds: -1 }),
      (err: unknown) =>
        err instanceof CdkSecurityDefaultsError &&
        err.code === SECURITY_DEFAULTS_ERROR_CODE.INVALID_HSTS_MAX_AGE,
    );

    assert.throws(
      () => resolveSecurityDefaults({ permissionsPolicy: 'camera=()\r\nX-Injected: 1' }),
      (err: unknown) =>
        err instanceof CdkSecurityDefaultsError &&
        err.code === SECURITY_DEFAULTS_ERROR_CODE.UNSAFE_HEADER_VALUE,
    );

    assert.throws(
      () =>
        resolveSecurityDefaults({
          profile: SECURITY_PROFILE.STRICT,
          contentSecurityPolicy: { scriptSrc: ["'self'", "'unsafe-eval'"] },
        }),
      (err: unknown) =>
        err instanceof CdkSecurityDefaultsError &&
        err.code === SECURITY_DEFAULTS_ERROR_CODE.INVALID_CSP_DIRECTIVE,
    );
  });
});
