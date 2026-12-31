/** Canonical CLI subcommand name for the reactive multi-repo CI watcher. */
export const WATCH_CI_CLI_COMMAND = 'watch-ci' as const;

/** Default timing, log-tail, and API base settings for `watch-ci`. */
export const WATCH_CI_DEFAULTS = /*#__PURE__*/ Object.freeze({
  TIMEOUT_SEC: 900,
  INITIAL_INTERVAL_SEC: 10,
  MAX_INTERVAL_SEC: 45,
  LOG_TAIL_LINES: 40,
  API_BASE_URL: 'https://api.github.com',
} as const);

/** Closed-world CLI flag names accepted by `watch-ci`. */
export const WATCH_CI_CLI_FLAG = /*#__PURE__*/ Object.freeze({
  REPOS: 'repos',
  REPO: 'repo',
  PR: 'pr',
  EXPECTED: 'expected',
  TIMEOUT_SEC: 'timeout-sec',
  INITIAL_INTERVAL_SEC: 'initial-interval-sec',
  MAX_INTERVAL_SEC: 'max-interval-sec',
  LOG_TAIL_LINES: 'log-tail-lines',
  FAIL_FAST: 'fail-fast',
  NO_FAIL_FAST: 'no-fail-fast',
  NOTIFY: 'notify',
  JSON: 'json',
  TOKEN: 'token',
  API_BASE_URL: 'api-base-url',
} as const);
