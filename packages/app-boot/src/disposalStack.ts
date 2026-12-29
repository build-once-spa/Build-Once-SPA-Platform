import type { DisposeCallback, PageHideTargetLike } from './types.ts';

const isPageHideTarget = (value: unknown): value is PageHideTargetLike => {
  if (typeof value !== 'object' || value === null) return false;
  return (
    'addEventListener' in value &&
    typeof value.addEventListener === 'function' &&
    'removeEventListener' in value &&
    typeof value.removeEventListener === 'function'
  );
};

/**
 * Resolves the browser `pagehide` event target safely in both browser and SSR/Node environments.
 * Returns `undefined` when `target` is `null` or `document` is unavailable.
 */
export const resolvePageHideTarget = (
  target?: PageHideTargetLike | null,
): PageHideTargetLike | undefined => {
  if (target === null) return undefined;
  if (target !== undefined) return target;
  if (typeof document === 'undefined') return undefined;
  return isPageHideTarget(globalThis) ? globalThis : undefined;
};

/** LIFO disposal stack managing `onDispose` cleanup callbacks. */
interface DisposalStack {
  readonly push: (fn: DisposeCallback) => void;
  readonly size: () => number;
  readonly drainLifo: () => Promise<void>;
}

/** Creates a LIFO cleanup stack that drains all registered callbacks even if one throws. */
export const createDisposalStack = (): DisposalStack => {
  const callbacks: DisposeCallback[] = [];

  return {
    push: (fn) => {
      callbacks.push(fn);
    },
    size: () => callbacks.length,
    drainLifo: async () => {
      let firstError: unknown;
      let hasError = false;

      while (callbacks.length > 0) {
        const fn = callbacks.pop();
        if (!fn) continue;
        try {
          await fn();
        } catch (err) {
          if (!hasError) {
            firstError = err;
            hasError = true;
          }
        }
      }

      if (hasError) throw firstError;
    },
  };
};
