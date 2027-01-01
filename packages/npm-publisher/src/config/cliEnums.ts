import { createEnumGuard } from './enumGuard.ts';

/** Frozen runtime enum-object for CLI subcommands supported by `dispatchPublishCliCommand`. */
export const PUBLISH_CLI_COMMAND = /*#__PURE__*/ Object.freeze({
  RENDER_NPMRC: 'render-npmrc',
  API_DIFF: 'api-diff',
  CHECK_SEMVER: 'check-semver',
  BOUNDARY_LINT: 'boundary-lint',
  PLAN: 'plan',
  PUBLISH: 'publish',
  HELP: 'help',
  HELP_FLAG: '--help',
} as const);

/** Union of supported npm-publisher CLI subcommand strings. */
export type PublishCliCommand = (typeof PUBLISH_CLI_COMMAND)[keyof typeof PUBLISH_CLI_COMMAND];

/** Runtime type guard validating whether an unknown value is a `PublishCliCommand`. */
export const isPublishCliCommand: (value: unknown) => value is PublishCliCommand =
  createEnumGuard(PUBLISH_CLI_COMMAND);

/** Frozen runtime enum-object for structured CLI envelope `type` discriminants. */
export const PUBLISH_CLI_RESPONSE_TYPE = /*#__PURE__*/ Object.freeze({
  NPMRC_RENDERED: 'NPMRC_RENDERED',
  BOUNDARY_LINT_PASSED: 'BOUNDARY_LINT_PASSED',
  BOUNDARY_LINT_FAILED: 'BOUNDARY_LINT_FAILED',
  PUBLISH_PLAN_READY: 'PUBLISH_PLAN_READY',
  PUBLISH_PLAN_INVALID: 'PUBLISH_PLAN_INVALID',
  PUBLISH_COMPLETED: 'PUBLISH_COMPLETED',
  PUBLISH_FAILED: 'PUBLISH_FAILED',
  CLI_HELP: 'CLI_HELP',
  UNKNOWN_COMMAND: 'UNKNOWN_COMMAND',
  INVALID_CLI_ARGS: 'INVALID_CLI_ARGS',
  API_SURFACE_BREAKING: 'API_SURFACE_BREAKING',
  API_SURFACE_DIFF: 'API_SURFACE_DIFF',
  SEMVER_COMPLIANCE_PASSED: 'SEMVER_COMPLIANCE_PASSED',
  SEMVER_COMPLIANCE_FAILED: 'SEMVER_COMPLIANCE_FAILED',
} as const);

/** Union of structured CLI envelope `type` discriminants. */
export type PublishCliResponseType =
  (typeof PUBLISH_CLI_RESPONSE_TYPE)[keyof typeof PUBLISH_CLI_RESPONSE_TYPE];

/** Runtime type guard validating whether an unknown value is a `PublishCliResponseType`. */
export const isPublishCliResponseType: (value: unknown) => value is PublishCliResponseType =
  createEnumGuard(PUBLISH_CLI_RESPONSE_TYPE);
