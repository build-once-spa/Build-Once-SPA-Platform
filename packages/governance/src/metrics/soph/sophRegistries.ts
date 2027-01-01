/** Output schema version for introduced-vs-modified sophistication attribution artifacts. */
export const SOPH_ATTRIBUTION_SCHEMA_VERSION = '1.0' as const;

/** Frozen attribution classification kinds for code changes. */
export const SOPH_ATTRIBUTION_KIND = Object.freeze({
  INTRODUCED: 'introduced',
  OWN_MODIFIED: 'own-modified',
  OTHER_MODIFIED: 'other-modified',
} as const);

const ATTRIBUTION_KIND_SET = new Set<string>(Object.values(SOPH_ATTRIBUTION_KIND));

/** Type guard for `SOPH_ATTRIBUTION_KIND` values. */
export const isSophAttributionKind = (
  value: unknown,
): value is (typeof SOPH_ATTRIBUTION_KIND)[keyof typeof SOPH_ATTRIBUTION_KIND] =>
  typeof value === 'string' && ATTRIBUTION_KIND_SET.has(value);
