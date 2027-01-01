import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { VERIFICATION_STATUS, VERIFICATION_STATUSES, isVerificationStatus } from '../deliveryConstants.ts';

describe('verificationStatusEnums', () => {
  it('exposes frozen verification statuses and ordered list', () => {
    assert.equal(Object.isFrozen(VERIFICATION_STATUS), true);
    assert.deepEqual(VERIFICATION_STATUS, { PASS: 'pass', FAIL: 'fail' });
    assert.deepEqual(VERIFICATION_STATUSES, ['pass', 'fail']);
  });

  it('validates runtime values with isVerificationStatus', () => {
    assert.equal(isVerificationStatus('pass'), true);
    assert.equal(isVerificationStatus('fail'), true);
    assert.equal(isVerificationStatus('cancelled'), false);
    assert.equal(isVerificationStatus('pending'), false);
    assert.equal(isVerificationStatus(undefined), false);
    assert.equal(isVerificationStatus(123), false);
  });
});
