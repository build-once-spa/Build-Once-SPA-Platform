/** Frozen canonical policy, guardrail, and hook verdict tokens used across `@build-once-spa/agentic`. */
export const POLICY_VERDICT = Object.freeze({
  ALLOW: 'allow',
  DENY: 'deny',
  BLOCK: 'block',
} as const);
