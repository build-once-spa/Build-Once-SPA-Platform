export const DEFAULT_SELECTOR_TIMEOUT_MS = 10000;
export const DEFAULT_SELECTOR_POLL_INTERVAL_MS = 100;

/** Configuration options controlling post-settle selector polling. */
export interface SelectorPollOptions {
  readonly expectSelector?: string | undefined;
  readonly selectorTimeoutMs?: number | undefined;
  readonly pollIntervalMs?: number | undefined;
  readonly sleep?: ((ms: number) => Promise<void>) | undefined;
  readonly now?: (() => number) | undefined;
}

/**
 * Evaluates a DOM snapshot callback and, when `expectSelector` is provided and not yet
 * present, polls at `pollIntervalMs` (default 100ms) until found or `selectorTimeoutMs`
 * (default 10000ms) elapses. Always evaluates at least once even when timeout is 0.
 */
export const pollForDomSnapshot = async <T extends { readonly selectorFound: boolean }>(
  evaluateOnce: () => Promise<T>,
  options: SelectorPollOptions,
): Promise<T> => {
  const hasSelector =
    typeof options.expectSelector === 'string' && options.expectSelector.length > 0;
  const timeoutMs = Math.max(0, options.selectorTimeoutMs ?? DEFAULT_SELECTOR_TIMEOUT_MS);
  const pollIntervalMs = Math.max(1, options.pollIntervalMs ?? DEFAULT_SELECTOR_POLL_INTERVAL_MS);
  const sleep =
    options.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? Date.now;

  const deadline = now() + timeoutMs;
  let snapshot = await evaluateOnce();
  if (!hasSelector || snapshot.selectorFound || timeoutMs === 0) {
    return snapshot;
  }

  while (!snapshot.selectorFound) {
    const remainingMs = deadline - now();
    if (remainingMs <= 0) break;
    await sleep(Math.min(pollIntervalMs, remainingMs));
    snapshot = await evaluateOnce();
  }

  return snapshot;
};
