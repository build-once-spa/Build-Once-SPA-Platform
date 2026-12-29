import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectTitleBodyMismatches, tokenizeBacklogText } from '../titleBodyMismatch.ts';

describe('backlog/titleBodyMismatch', () => {
  it('tokenizes camelCase and flags missing conventional scopes', () => {
    assert.ok(tokenizeBacklogText('feat(agentic): priorityScoreAudit').includes('priority'));
    const findings = detectTitleBodyMismatches([
      {
        repo: 'org/a',
        number: 5,
        title: 'fix(player): subtitle overlap',
        body: '## Summary\nAdjusts database migration timeout.',
      },
    ]);
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.number, 5);
  });
});
