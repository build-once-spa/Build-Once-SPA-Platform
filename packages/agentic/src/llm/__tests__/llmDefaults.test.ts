import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LLM_DEFAULTS } from '../llmDefaults.ts';

describe('LLM_DEFAULTS', () => {
  it('exposes frozen canonical LLM egress, API style, and auth mode defaults', () => {
    assert.equal(Object.isFrozen(LLM_DEFAULTS), true);
    assert.equal(LLM_DEFAULTS.egressPolicy, 'local-only');
    assert.equal(LLM_DEFAULTS.apiStyle, 'openai-chat');
    assert.equal(LLM_DEFAULTS.authMode, 'none');
  });
});
