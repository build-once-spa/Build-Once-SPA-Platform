import type { LlmApiStyle, LlmAuthMode, LlmEgressPolicy, LlmModelProfileSlot } from './types.ts';

/** Supported wire-protocol styles for self-hosted and cloud LLM gateways. */
export const LLM_API_STYLES: readonly LlmApiStyle[] = Object.freeze([
  'openai-chat',
  'openai-responses',
  'anthropic-messages',
]);

/** Type guard for `LlmApiStyle`. */
export const isLlmApiStyle = (value: unknown): value is LlmApiStyle =>
  typeof value === 'string' && LLM_API_STYLES.some((item) => item === value);

/** Supported authentication modes for self-hosted and virtual-key gateways. */
export const LLM_AUTH_MODES: readonly LlmAuthMode[] = Object.freeze([
  'bearer',
  'api-key',
  'none',
]);

/** Type guard for `LlmAuthMode`. */
export const isLlmAuthMode = (value: unknown): value is LlmAuthMode =>
  typeof value === 'string' && LLM_AUTH_MODES.some((item) => item === value);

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
