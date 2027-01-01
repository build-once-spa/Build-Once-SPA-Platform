/** Default Git refs used by VCS adapters and changeset/impact diff resolution. */
export const VCS_DEFAULTS = Object.freeze({
  baseRef: 'origin/main',
  headRef: 'HEAD',
} as const);
