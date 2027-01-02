import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseBudgetState } from '../budgetStateParser.ts';

describe('budgetStateParser', () => {
  it('parses a valid v1.0 budget state and rejects unsupported schema versions', () => {
    const parsed = parseBudgetState({
      schemaVersion: '1.0',
      updatedAt: '2026-01-01T00:00:00.000Z',
      counters: { tokens: 100, usd: 0.5 },
      windowExtension: { extraTokens: 50 },
      grants: [{ grantedAt: '2026-01-01T00:00:00.000Z', reason: 'test', extraCalls: 5 }],
    });

    assert.equal(parsed.counters.tokens, 100);
    assert.equal(parsed.windowExtension.extraTokens, 50);
    assert.equal(parsed.grants.length, 1);
    assert.throws(() => parseBudgetState({ schemaVersion: '2.0' }), /Unsupported budget state schemaVersion/);
  });
});
