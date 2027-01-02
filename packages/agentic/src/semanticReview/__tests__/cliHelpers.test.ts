import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatRubricListText, parseSemanticReviewFlags } from '../cliHelpers.ts';
import { DEFAULT_RUBRIC_REGISTRY } from '../rubricRegistry.ts';

describe('semanticReview cliHelpers', () => {
  it('parses valid CLI flags, rejects invalid integers, and formats rubric list text', () => {
    const parsed = parseSemanticReviewFlags({
      'list-rubrics': true,
      'max-modules': '5',
      json: true,
    });
    assert.equal(parsed.listRubrics, true);
    assert.equal(parsed.selection.maxModules, 5);
    assert.throws(() => parseSemanticReviewFlags({ 'max-modules': '-1' }));

    const compactText = formatRubricListText(DEFAULT_RUBRIC_REGISTRY.list(), true);
    assert.ok(compactText.includes('architecture-risk@1.0.0'));
  });
});
