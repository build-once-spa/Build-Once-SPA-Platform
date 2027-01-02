/** Canonical HTTP `User-Agent` header value for governance API requests. */
export const USER_AGENT = 'build-once-spa-governance' as const;

/** Default HTTP transport settings for governance tracker and provider clients. */
export const HTTP_DEFAULTS = Object.freeze({
  timeoutMs: 10_000,
} as const);
