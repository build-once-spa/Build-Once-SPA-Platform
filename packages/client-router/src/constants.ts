/** Canonical browser history routing modes supported by `@build-once-spa/client-router`. */
export const HISTORY_MODE = /*#__PURE__*/ Object.freeze({
  HISTORY: 'history',
  HASH: 'hash',
} as const);

/** Canonical browser history navigation commit actions. */
export const NAVIGATION_ACTION = Object.freeze({
  PUSH: 'push',
  REPLACE: 'replace',
} as const);
