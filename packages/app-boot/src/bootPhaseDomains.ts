/** Canonical 7-phase lifecycle identifiers for SPA boot pipelines. */
export const BOOT_PHASE = /*#__PURE__*/ Object.freeze({
  ENV: 'env',
  PREPARE: 'prepare',
  SERVICES: 'services',
  MOUNT: 'mount',
  PRELOAD_ROUTE: 'preloadRoute',
  START: 'start',
  DISPOSE: 'dispose',
} as const);

/** Deterministic 7-phase lifecycle order for SPA boot pipelines. */
export type BootPhase = (typeof BOOT_PHASE)[keyof typeof BOOT_PHASE];

/** Canonical outcome statuses recorded for each boot phase in the structured trace. */
export const BOOT_TRACE_STATUS = /*#__PURE__*/ Object.freeze({
  OK: 'ok',
  SKIPPED: 'skipped',
  ERROR: 'error',
} as const);

/** Outcome status recorded for each boot phase in the structured trace. */
export type BootTraceStatus = (typeof BOOT_TRACE_STATUS)[keyof typeof BOOT_TRACE_STATUS];
