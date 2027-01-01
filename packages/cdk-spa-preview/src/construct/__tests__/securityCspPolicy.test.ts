import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CdkSecurityDefaultsError,
  PROFILE_CSP_BASE,
  assertSafeHeaderValue,
  serializeCspDirectives,
} from '../securityCspPolicy.ts';
import { SECURITY_DEFAULTS_ERROR_CODE, SECURITY_PROFILE } from '../securityProfileEnums.ts';

describe('cdk-spa-preview securityCspPolicy', () => {
  it('serializes canonical CSP directives and trims safe header values', () => {
    const csp = serializeCspDirectives(PROFILE_CSP_BASE[SECURITY_PROFILE.STRICT], SECURITY_PROFILE.STRICT);
    assert.match(csp, /^default-src 'self'; script-src 'self'/);
    assert.equal(assertSafeHeaderValue('  nosniff  ', 'xContentTypeOptions'), 'nosniff');
  });

  it('throws CdkSecurityDefaultsError on unsafe header characters or empty directives', () => {
    assert.throws(
      () => assertSafeHeaderValue('bad\nvalue', 'test'),
      (err: unknown) =>
        err instanceof CdkSecurityDefaultsError &&
        err.code === SECURITY_DEFAULTS_ERROR_CODE.UNSAFE_HEADER_VALUE,
    );

    assert.throws(
      () => serializeCspDirectives({}, SECURITY_PROFILE.BALANCED),
      (err: unknown) =>
        err instanceof CdkSecurityDefaultsError &&
        err.code === SECURITY_DEFAULTS_ERROR_CODE.INVALID_CSP_DIRECTIVE,
    );
  });
});
