import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  LLM_API_STYLES,
  LLM_AUTH_MODES,
  LLM_EGRESS_POLICIES,
  LLM_MODEL_PROFILE_SLOTS,
  isLlmApiStyle,
  isLlmAuthMode,
  isLlmEgressPolicy,
  isLlmModelProfileSlot,
} from '../constants.ts';

describe('llm constants', () => {
  it('exposes frozen enums and accurate type guards', () => {
    assert.equal(Object.isFrozen(LLM_API_STYLES), true);
    assert.equal(Object.isFrozen(LLM_AUTH_MODES), true);
    assert.equal(Object.isFrozen(LLM_EGRESS_POLICIES), true);
    assert.equal(Object.isFrozen(LLM_MODEL_PROFILE_SLOTS), true);

    assert.equal(isLlmApiStyle('openai-responses'), true);
    assert.equal(isLlmApiStyle('invalid'), false);
    assert.equal(isLlmAuthMode('bearer'), true);
    assert.equal(isLlmAuthMode('basic'), false);
    assert.equal(isLlmEgressPolicy('hybrid-fallback'), true);
    assert.equal(isLlmEgressPolicy('deny-all'), false);
    assert.equal(isLlmModelProfileSlot('planner'), true);
    assert.equal(isLlmModelProfileSlot('unknown'), false);
  });
});
