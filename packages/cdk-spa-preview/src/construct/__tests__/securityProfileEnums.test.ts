import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SECURITY_DEFAULTS_ERROR_CODE,
  SECURITY_PROFILE,
  isSecurityDefaultsErrorCode,
  isSecurityProfile,
} from '../securityProfileEnums.ts';

describe('cdk-spa-preview securityProfileEnums', () => {
  it('validates security profiles and error codes with frozen enums', () => {
    assert.equal(Object.isFrozen(SECURITY_PROFILE), true);
    assert.equal(Object.isFrozen(SECURITY_DEFAULTS_ERROR_CODE), true);
    assert.equal(isSecurityProfile('strict'), true);
    assert.equal(isSecurityProfile('invalid'), false);
    assert.equal(isSecurityDefaultsErrorCode('UNSAFE_HEADER_VALUE'), true);
    assert.equal(isSecurityDefaultsErrorCode('OTHER'), false);
  });
});
