import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCircuitBreakerPrompt } from '../circuitBreakerPrompt.ts';

describe('circuitBreakerPrompt', () => {
  it('formats warn and block prompts with breached dimensions', () => {
    const breached = [
      {
        dimension: 'tokens' as const,
        level: 'hard' as const,
        actual: 200_000,
        limit: 150_000,
        baseLimit: 150_000,
        extra: 0,
      },
    ];

    const warn = buildCircuitBreakerPrompt('warn', breached, undefined);
    const block = buildCircuitBreakerPrompt('block', breached, 'edit_file');

    assert.match(warn, /soft-warning/);
    assert.match(block, /for tool "edit_file"/);
    assert.match(block, /tokens=200000/);
  });
});
