import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  RFC_INLINE_LINKS_MODE,
  RFC_INLINE_LINK_VIOLATION_CODE,
  isRfcInlineLinkViolationCode,
  isRfcInlineLinksMode,
} from '../rfcInlineLinksEnums.ts';

describe('rfc/rfcInlineLinksEnums', () => {
  it('freezes mode and violation code enums and validates runtime guards', () => {
    assert.equal(Object.isFrozen(RFC_INLINE_LINKS_MODE), true);
    assert.equal(Object.isFrozen(RFC_INLINE_LINK_VIOLATION_CODE), true);
    assert.equal(isRfcInlineLinksMode(RFC_INLINE_LINKS_MODE.ERROR), true);
    assert.equal(isRfcInlineLinksMode('bogus'), false);
    assert.equal(isRfcInlineLinkViolationCode(RFC_INLINE_LINK_VIOLATION_CODE.MISSING_RULE_HEADING), true);
    assert.equal(isRfcInlineLinkViolationCode('BOGUS'), false);
  });
});
