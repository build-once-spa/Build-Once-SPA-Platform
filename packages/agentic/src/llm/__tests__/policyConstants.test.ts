import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  LLM_EGRESS_POLICIES,
  LLM_MODEL_PROFILE_SLOTS,
  isLlmEgressPolicy,
  isLlmModelProfileSlot,
} from '../policyConstants.ts';

describe('llm policyConstants', () => {
  it('exposes frozen enums and accurate type guards', () => {
    assert.equal(Object.isFrozen(LLM_EGRESS_POLICIES), true);
    assert.equal(Object.isFrozen(LLM_MODEL_PROFILE_SLOTS), true);

    assert.equal(isLlmEgressPolicy('hybrid-fallback'), true);
    assert.equal(isLlmEgressPolicy('local-only'), true);
    assert.equal(isLlmEgressPolicy('deny-all'), false);
    assert.equal(isLlmModelProfileSlot('planner'), true);
    assert.equal(isLlmModelProfileSlot('unknown'), false);
  });
});
