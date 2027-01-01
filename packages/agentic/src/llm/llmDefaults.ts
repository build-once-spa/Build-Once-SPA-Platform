/** Canonical defaults for LLM endpoint validation and CLI configuration. */
export const LLM_DEFAULTS = Object.freeze({
  egressPolicy: 'local-only',
  apiStyle: 'openai-chat',
  authMode: 'none',
} as const);
