import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectCrossRepoDuplicates } from '../crossRepoDuplicates.ts';

describe('backlog/crossRepoDuplicates', () => {
  it('clusters open issues across distinct repos by Jaccard similarity', () => {
    const groups = detectCrossRepoDuplicates([
      {
        repo: 'org/a',
        number: 1,
        title: 'feat: add deterministic backlog audit script',
        body: 'B',
        state: 'OPEN',
      },
      {
        repo: 'org/b',
        number: 2,
        title: 'feat: deterministic backlog audit script',
        body: 'B',
        state: 'OPEN',
      },
    ]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0]?.items.length, 2);
  });
});
