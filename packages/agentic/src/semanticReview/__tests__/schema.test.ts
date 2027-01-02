import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { containsSensitiveLeak, validateEvidencePacket, validateReviewerResponse } from '../schema.ts';

describe('semanticReview schema', () => {
  it('detects sensitive paths/tokens and rejects malformed packets or invalid severity', () => {
    assert.equal(containsSensitiveLeak('/Users/dev/project/file.ts'), true);
    assert.equal(containsSensitiveLeak('packages/agentic/src/index.ts'), false);
    assert.equal(validateEvidencePacket(null).ok, false);

    const res = validateReviewerResponse(
      {
        modelId: 'm1',
        findings: [{
          evidenceId: 'ev-1',
          path: 'a.ts',
          criterionId: 'c1',
          severity: 'bogus',
          summary: 's',
          recommendation: 'r',
          confidence: 2,
        }],
      },
      new Set(['ev-1']),
      new Set(['c1']),
    );
    assert.equal(res.ok, false);
    assert.ok(res.errors.length >= 2);
  });
});
