import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseIsoMs, validateWaiverEntry } from '#waivers/waiverValidation.ts';

describe('waiverValidation', () => {
  it('parses ISO dates and rejects malformed or expired entries', () => {
    const nowMs = Date.parse('2026-06-01T00:00:00Z');
    assert.ok(parseIsoMs('2026-06-15') !== undefined);
    assert.equal(parseIsoMs('not-a-date'), undefined);

    const okRes = validateWaiverEntry(
      {
        ruleId: 'no-any',
        scope: 'src/**',
        owner: '@alice',
        reason: 'Legacy',
        issueUrl: '#1',
        expiresAt: '2026-06-30',
      },
      0,
      nowMs,
      90,
    );
    assert.equal(okRes.errors.length, 0);
    assert.equal(okRes.expired, false);

    const badRes = validateWaiverEntry('bad', 0, nowMs, 90);
    assert.equal(badRes.errors[0]?.code, 'INVALID_SCHEMA');
  });
});
