/** Canonical validator inventory ID for the CI completeness gate. */
export const CI_COMPLETENESS_VALIDATOR_ID = 'ci-completeness' as const;

/** Canonical CLI subcommand name for the CI completeness gate. */
export const CI_COMPLETENESS_CLI_COMMAND = 'check-ci-completeness' as const;

/** Closed-world CLI flag names accepted by `check-ci-completeness`. */
export const CI_COMPLETENESS_CLI_FLAG = /*#__PURE__*/ Object.freeze({
  REPO: 'repo',
  PR: 'pr',
  SHA: 'sha',
  EXPECTED: 'expected',
  WAIT: 'wait',
  TIMEOUT_SEC: 'timeout-sec',
  TOKEN: 'token',
  API_BASE_URL: 'api-base-url',
} as const);
