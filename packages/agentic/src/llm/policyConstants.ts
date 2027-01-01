import type { LlmEgressPolicy, LlmModelProfileSlot } from './types.ts';

/** Egress enforcement policy for resolved LLM endpoints. */
export const LLM_EGRESS_POLICIES: readonly LlmEgressPolicy[] = Object.freeze([
  'local-only',
  'hybrid-fallback',
]);

/** Type guard for `LlmEgressPolicy`. */
export const isLlmEgressPolicy = (value: unknown): value is LlmEgressPolicy =>
  typeof value === 'string' && LLM_EGRESS_POLICIES.some((item) => item === value);

/** Role and specialized model profile slots mapped to gateway model aliases. */
export const LLM_MODEL_PROFILE_SLOTS: readonly LlmModelProfileSlot[] = Object.freeze([
  'planner',
  'executor',
  'mechanical',
  'fim',
  'embeddings',
]);

/** Type guard for `LlmModelProfileSlot`. */
export const isLlmModelProfileSlot = (value: unknown): value is LlmModelProfileSlot =>
  typeof value === 'string' && LLM_MODEL_PROFILE_SLOTS.some((item) => item === value);
