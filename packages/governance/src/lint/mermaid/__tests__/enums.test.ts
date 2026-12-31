import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MERMAID_CHECK_MODE,
  MERMAID_VIOLATION_CODE,
  isMermaidCheckMode,
  isMermaidViolationCode,
} from '../enums.ts';

describe('lint/mermaid/enums', () => {
  it('freezes mode and violation code enums and validates runtime guards', () => {
    assert.equal(Object.isFrozen(MERMAID_CHECK_MODE), true);
    assert.equal(Object.isFrozen(MERMAID_VIOLATION_CODE), true);
    assert.equal(isMermaidCheckMode(MERMAID_CHECK_MODE.ERROR), true);
    assert.equal(isMermaidCheckMode('bogus'), false);
    assert.equal(isMermaidViolationCode(MERMAID_VIOLATION_CODE.HTML_TAG), true);
    assert.equal(isMermaidViolationCode('BOGUS'), false);
  });
});
