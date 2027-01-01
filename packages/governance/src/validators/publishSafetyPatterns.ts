/** Outreach and promotional filenames that must never be tracked or published in OSS packages. */
export const FORBIDDEN_OUTREACH_FILENAMES: readonly string[] = Object.freeze([
  'OUTREACH.md',
  'OUTREACH.pdf',
  'PITCH.md',
  'SHOW_HN.md',
  'MARKETING.md',
  'PROMO.md',
]);

/** Promotional and outreach content patterns that must not leak into published packages or docs. */
export const FORBIDDEN_PROMO_CONTENT_PATTERNS: readonly string[] = Object.freeze([
  'Show HN', // publish-safety-allow
  'Video-Dev Slack', // publish-safety-allow
  'outreach kit', // publish-safety-allow
  'OUTREACH.md', // publish-safety-allow
  'OSS Pickup Potential', // publish-safety-allow
  'Instant Hirability', // publish-safety-allow
  'track:instant-hirability', // publish-safety-allow
  'Cold DM', // publish-safety-allow
  'interview pitch', // publish-safety-allow
]);
