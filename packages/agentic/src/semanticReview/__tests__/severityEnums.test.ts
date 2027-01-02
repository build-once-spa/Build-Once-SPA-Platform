import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SEMANTIC_REVIEW_SEVERITY, isSemanticReviewSeverity } from '../severityEnums.ts';

describe('severityEnums', () => {
  it('freezes SEMANTIC_REVIEW_SEVERITY and validates via type guard', () => {
    assert.equal(Object.isFrozen(SEMANTIC_REVIEW_SEVERITY), true);
    for (const sev of ['info', 'low', 'medium', 'high', 'critical']) {
      assert.equal(isSemanticReviewSeverity(sev), true);
    }
    assert.equal(isSemanticReviewSeverity('blocker'), false);
    assert.equal(isSemanticReviewSeverity(undefined), false);
  });
});
