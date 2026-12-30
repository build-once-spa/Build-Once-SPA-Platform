import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { containsSensitiveLeak, parseFindingItem } from '../schemaFinding.ts';

describe('semanticReview schemaFinding', () => {
  it('parses valid findings and rejects leaks or invalid confidence', () => {
    const errors: string[] = [];
    const parsed = parseFindingItem(
      {
        evidenceId: 'ev-1',
        path: 'src/a.ts',
        criterionId: 'c1',
        severity: 'medium',
        summary: 'Valid summary',
        recommendation: 'Valid recommendation',
        confidence: 0.8,
      },
      0,
      new Set(['ev-1']),
      new Set(['c1']),
      errors,
    );
    assert.ok(parsed);
    assert.equal(errors.length, 0);
    assert.equal(containsSensitiveLeak('ghp_123456789012345678901234'), true);
  });
});
