/** Supported output formats for `build-once-gov audit-literals`. */
export const LITERAL_CENSUS_FORMAT = Object.freeze({
  JSON: 'json',
  MARKDOWN: 'markdown',
} as const);

/** Union of supported literal census output formats. */
export type LiteralCensusFormat = (typeof LITERAL_CENSUS_FORMAT)[keyof typeof LITERAL_CENSUS_FORMAT];

/** Type guard for `LiteralCensusFormat`. */
export const isLiteralCensusFormat = (value: string): value is LiteralCensusFormat =>
  value === LITERAL_CENSUS_FORMAT.JSON || value === LITERAL_CENSUS_FORMAT.MARKDOWN;
