import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEPRECATION_CHECK_MODE,
  DEPRECATION_VIOLATION_CODE,
  isDeprecationCheckMode,
  isDeprecationViolationCode,
} from '../enums.ts';

describe('deprecation enums', () => {
  it('freezes mode and violation code enums and guards values', () => {
    assert.equal(Object.isFrozen(DEPRECATION_CHECK_MODE), true);
    assert.equal(Object.isFrozen(DEPRECATION_VIOLATION_CODE), true);
    assert.equal(isDeprecationCheckMode(DEPRECATION_CHECK_MODE.OFF), true);
    assert.equal(isDeprecationCheckMode(DEPRECATION_CHECK_MODE.WARN), true);
    assert.equal(isDeprecationCheckMode(DEPRECATION_CHECK_MODE.ERROR), true);
    assert.equal(isDeprecationCheckMode('invalid'), false);
    assert.equal(isDeprecationViolationCode(DEPRECATION_VIOLATION_CODE.MISSING_REPLACEMENT), true);
    assert.equal(isDeprecationViolationCode(DEPRECATION_VIOLATION_CODE.MISSING_SUNSET), true);
    assert.equal(isDeprecationViolationCode(DEPRECATION_VIOLATION_CODE.EXPIRED_SUNSET), true);
    assert.equal(isDeprecationViolationCode(DEPRECATION_VIOLATION_CODE.SELF_DEPRECATED_IMPORT), true);
    assert.equal(isDeprecationViolationCode('OTHER'), false);
  });
});
