/** Canonical CLI subcommand name for the reactive multi-repo CI watcher. */
export const WATCH_CI_CLI_COMMAND = 'watch-ci' as const;

/** Default maximum watch duration in seconds before timing out. */
export const DEFAULT_WATCH_TIMEOUT_SEC = 900 as const;

/** Default initial polling interval in seconds. */
export const DEFAULT_INITIAL_INTERVAL_SEC = 10 as const;

/** Default maximum polling interval in seconds under adaptive backoff. */
export const DEFAULT_MAX_INTERVAL_SEC = 45 as const;

/** Default number of trailing log lines to fetch per failed job. */
export const DEFAULT_LOG_TAIL_LINES = 40 as const;

/** Default GitHub REST/GraphQL API base URL. */
export const DEFAULT_WATCH_CI_API_BASE = 'https://api.github.com' as const;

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
