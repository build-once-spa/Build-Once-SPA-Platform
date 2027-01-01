import type { LlmApiStyle, LlmAuthMode } from './types.ts';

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
