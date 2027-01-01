/** Canonical defaults for CloudFront canary routing cookies and query parameters. */
export const CANARY_DEFAULTS = Object.freeze({
  cookieName: 'spa_release_channel',
  queryParamName: 'release',
} as const);
