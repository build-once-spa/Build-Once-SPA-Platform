import assert from 'node:assert/strict';
import test from 'node:test';
import { extractDuplicateItems, jaccardSimilarity, normalizeDuplicatePair } from '../contextDuplicatesHelpers.ts';

test('extractDuplicateItems and jaccardSimilarity tokenize and score lines deterministically', () => {
  const items = extractDuplicateItems('a.md', '# Heading\nMust always validate inputs carefully', 3);
  assert.equal(items.length, 1);
  assert.equal(jaccardSimilarity(new Set(['a', 'b']), new Set(['b', 'c'])), 1 / 3);
  assert.equal(normalizeDuplicatePair('/repo', 'b.md', 'a.md'), 'a.md<->b.md');
});
