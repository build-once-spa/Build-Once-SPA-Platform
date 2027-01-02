/** Supported build-time HTML app-shell injection strategies. */
export const APP_SHELL_MODE = /*#__PURE__*/ Object.freeze({
  PRERENDER: 'prerender',
  DELAYED: 'delayed',
  CANVAS_ONLY: 'canvas-only',
} as const);

/** Supported build-time HTML app-shell injection strategies. */
export type AppShellMode = (typeof APP_SHELL_MODE)[keyof typeof APP_SHELL_MODE];
