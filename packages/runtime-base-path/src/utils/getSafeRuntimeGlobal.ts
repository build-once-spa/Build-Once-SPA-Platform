import type { GlobalRuntimeLike } from '../types.ts';

/**
 * Safe global lookup compatible with legacy Smart TV engines (e.g. Chromium 53-70
 * on Tizen 4/5 and WebOS 4/5) that predate `globalThis`.
 */
export const getSafeRuntimeGlobal = (
  explicitGlobal?: GlobalRuntimeLike,
): GlobalRuntimeLike => {
  if (explicitGlobal) {
    return explicitGlobal;
  }

  if (typeof globalThis !== 'undefined') {
    return globalThis as unknown as GlobalRuntimeLike;
  }
  if (typeof window !== 'undefined') {
    return window as unknown as GlobalRuntimeLike;
  }
  if (typeof self !== 'undefined') {
    return self as unknown as GlobalRuntimeLike;
  }

  return {};
};
