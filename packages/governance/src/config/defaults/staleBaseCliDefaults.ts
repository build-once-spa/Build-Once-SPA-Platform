/** Canonical validator inventory ID for the stale-base-branch gate. */
export const STALE_BASE_VALIDATOR_ID = 'stale-base-branch' as const;

/** Canonical CLI subcommand name for the stale-base-branch gate. */
export const STALE_BASE_CLI_COMMAND = 'check-stale-base' as const;

/** Closed-world CLI flag names accepted by `check-stale-base`. */
export const STALE_BASE_CLI_FLAG = /*#__PURE__*/ Object.freeze({
  ROOT: 'root',
  CONFIG: 'config',
  BASE: 'base',
  HEAD: 'head',
  MAX_COMMITS_BEHIND: 'max-commits-behind',
  MAX_AGE_HOURS: 'max-age-hours',
} as const);

/** Closed-world HTTP-aligned status codes returned by `handleCheckStaleBase`. */
export const STALE_BASE_HTTP_STATUS = /*#__PURE__*/ Object.freeze({
  UNPROCESSABLE_ENTITY: 422,
} as const);
