/** Supported signing algorithms for runtime-config overlay artifacts. */
export const RUNTIME_CONFIG_SIGNING_ALGORITHM = Object.freeze({
  HMAC_SHA256: 'hmac-sha256',
} as const);

export type RuntimeConfigSigningAlgorithm =
  (typeof RUNTIME_CONFIG_SIGNING_ALGORITHM)[keyof typeof RUNTIME_CONFIG_SIGNING_ALGORITHM];

const SIGNING_ALGORITHM_SET = new Set<string>(Object.values(RUNTIME_CONFIG_SIGNING_ALGORITHM));

/** Type guard for `RuntimeConfigSigningAlgorithm`. */
export const isRuntimeConfigSigningAlgorithm = (
  value: unknown,
): value is RuntimeConfigSigningAlgorithm =>
  typeof value === 'string' && SIGNING_ALGORITHM_SET.has(value);
