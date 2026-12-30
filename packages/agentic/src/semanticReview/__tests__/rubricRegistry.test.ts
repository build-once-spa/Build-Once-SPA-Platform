import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSemanticReviewError } from '../errors.ts';
import { DEFAULT_RUBRIC_REGISTRY, DEFAULT_SEMANTIC_RUBRIC_ID, createRubricRegistry } from '../rubricRegistry.ts';

describe('semanticReview rubricRegistry', () => {
  it('resolves built-in versioned rubrics and fails closed on unknown ids', () => {
    const def = DEFAULT_RUBRIC_REGISTRY.get(DEFAULT_SEMANTIC_RUBRIC_ID);
    assert.equal(def.version, '1.0.0');
    assert.ok(DEFAULT_RUBRIC_REGISTRY.list().length >= 2);

    const custom = createRubricRegistry();
    custom.register({ ...def, version: '1.1.0' });
    assert.equal(custom.get(DEFAULT_SEMANTIC_RUBRIC_ID).version, '1.1.0');
    assert.equal(custom.get(DEFAULT_SEMANTIC_RUBRIC_ID, '1.0.0').version, '1.0.0');
    assert.throws(
      () => custom.get('nonexistent'),
      (err: unknown) => isSemanticReviewError(err) && err.code === 'UNKNOWN_RUBRIC',
    );
  });
});
