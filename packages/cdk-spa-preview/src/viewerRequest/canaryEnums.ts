/** Canary routing channel overrides supported by the CloudFront viewer-request function. */
export const CANARY_CHANNEL = Object.freeze({
  CANARY: 'canary',
  STABLE: 'stable',
} as const);

export type CanaryChannel = (typeof CANARY_CHANNEL)[keyof typeof CANARY_CHANNEL];

const CANARY_CHANNEL_SET = new Set<string>(Object.values(CANARY_CHANNEL));

/** Type guard for `CanaryChannel`. */
export const isCanaryChannel = (value: unknown): value is CanaryChannel =>
  typeof value === 'string' && CANARY_CHANNEL_SET.has(value);
