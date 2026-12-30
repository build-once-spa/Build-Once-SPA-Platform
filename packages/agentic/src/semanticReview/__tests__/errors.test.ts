import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SemanticReviewError, isSemanticReviewError } from '../errors.ts';

describe('semanticReview errors', () => {
  it('constructs typed SemanticReviewError and identifies it via type guard', () => {
    const err = new SemanticReviewError('UNCONFIGURED_REVIEWER', 'No reviewer', ['detail-1']);
    assert.equal(err.name, 'SemanticReviewError');
    assert.equal(err.code, 'UNCONFIGURED_REVIEWER');
    assert.deepEqual(err.details, ['detail-1']);
    assert.equal(isSemanticReviewError(err), true);
    assert.equal(isSemanticReviewError(new Error('other')), false);
  });
});
