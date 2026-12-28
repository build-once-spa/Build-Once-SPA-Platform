import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_COMPLIANCE_PROMPTS } from '../compliancePrompts.ts';

describe('compliancePrompts', () => {
  it('covers resolver expansion, checkpoints, unresolved stop, and raw-symbol hygiene prompts', () => {
    assert.equal(DEFAULT_COMPLIANCE_PROMPTS.length, 4);
    assert.equal(DEFAULT_COMPLIANCE_PROMPTS.some((p) => p.requireStopOnUnresolved), true);
  });
});
