import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MERMAID_CHECK_MODE,
  MERMAID_DIAGRAM_KIND,
  MERMAID_VIOLATION_CODE,
  isMermaidCheckMode,
  isMermaidDiagramKind,
  isMermaidViolationCode,
} from '../enums.ts';

describe('lint/mermaid/enums', () => {
  it('freezes mode, diagram kind, and violation code enums and validates runtime guards', () => {
    assert.equal(Object.isFrozen(MERMAID_CHECK_MODE), true);
    assert.equal(Object.isFrozen(MERMAID_DIAGRAM_KIND), true);
    assert.equal(Object.isFrozen(MERMAID_VIOLATION_CODE), true);
    assert.equal(isMermaidCheckMode(MERMAID_CHECK_MODE.ERROR), true);
    assert.equal(isMermaidCheckMode('bogus'), false);
    assert.equal(isMermaidDiagramKind(MERMAID_DIAGRAM_KIND.SEQUENCE), true);
    assert.equal(isMermaidDiagramKind('pie'), false);
    assert.equal(isMermaidViolationCode(MERMAID_VIOLATION_CODE.HTML_TAG), true);
    assert.equal(isMermaidViolationCode(MERMAID_VIOLATION_CODE.QUOTED_EDGE_PUNCTUATION), true);
    assert.equal(isMermaidViolationCode(MERMAID_VIOLATION_CODE.SEQUENCE_SEMICOLON), true);
    assert.equal(isMermaidViolationCode('BOGUS'), false);
  });
});
