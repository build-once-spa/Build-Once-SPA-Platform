import path from 'node:path';

/** Frozen list of outreach/promotional filenames (case-insensitive) forbidden from publishable repositories. */
export const FORBIDDEN_OUTREACH_FILENAMES = /*#__PURE__*/ Object.freeze([
  ['OUTREACH', 'md'].join('.'),
  ['OUTREACH', 'pdf'].join('.'),
  ['PITCH', 'md'].join('.'),
  ['SHOW_HN', 'md'].join('.'),
  ['MARKETING', 'md'].join('.'),
  ['PROMO', 'md'].join('.'),
] as const);

const FORBIDDEN_OUTREACH_FILENAME_SET: ReadonlySet<string> = new Set(
  FORBIDDEN_OUTREACH_FILENAMES.map((name) => name.toLowerCase()),
);

/** Returns true when a relative path's basename matches a forbidden outreach/promo filename (case-insensitive). */
export const isForbiddenOutreachFilename = (relPath: string): boolean => {
  const baseName = path.posix.basename(relPath.replace(/\\/g, '/')).toLowerCase();
  return FORBIDDEN_OUTREACH_FILENAME_SET.has(baseName);
};

/** Frozen list of promotional/outreach content patterns forbidden from publishable repositories. */
export const FORBIDDEN_PROMO_CONTENT_PATTERNS = /*#__PURE__*/ Object.freeze([
  ['Show', 'HN'].join(' '),
  ['Video-Dev', 'Slack'].join(' '),
  ['outreach', 'kit'].join(' '),
  ['OUTREACH', 'md'].join('.'),
  ['OSS Pickup', 'Potential'].join(' '),
  ['Instant', 'Hirability'].join(' '),
  ['track:instant', 'hirability'].join('-'),
  ['Cold', 'DM'].join(' '),
  ['interview', 'pitch'].join(' '),
] as const);

const FORBIDDEN_PROMO_CONTENT_LOWER = /*#__PURE__*/ Object.freeze(
  FORBIDDEN_PROMO_CONTENT_PATTERNS.map((pattern) => ({
    label: pattern,
    lower: pattern.toLowerCase(),
  })),
);

/** Returns the matched forbidden promotional content pattern on a line, or `undefined`. */
export const matchForbiddenPromoContent = (line: string): string | undefined => {
  const lower = line.toLowerCase();
  for (const entry of FORBIDDEN_PROMO_CONTENT_LOWER) {
    if (lower.includes(entry.lower)) return entry.label;
  }
  return undefined;
};
