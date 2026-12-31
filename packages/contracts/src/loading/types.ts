import type { LOAD_TIER } from './enums.ts';

/** Bundle/chunk loading priority tier classification. */
export type LoadTier = (typeof LOAD_TIER)[keyof typeof LOAD_TIER];
