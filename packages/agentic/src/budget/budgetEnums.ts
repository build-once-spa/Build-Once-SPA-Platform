/** Closed-world gate decisions returned by `evaluateCircuitBreaker`. */
export const CIRCUIT_BREAKER_DECISION = /*#__PURE__*/ Object.freeze({
  ALLOW: 'allow',
  WARN: 'warn',
  BLOCK: 'block',
} as const);

/** Gate decision returned by `evaluateCircuitBreaker`. */
export type CircuitBreakerDecision = (typeof CIRCUIT_BREAKER_DECISION)[keyof typeof CIRCUIT_BREAKER_DECISION];
