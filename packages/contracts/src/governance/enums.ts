import { createEnumGuard } from '../enums/index.ts';
import type {
  AgenticTaskClass,
  CheckStatus,
  EnforcementSeverity,
  FindingSeverity,
  InvariantRatchetMode,
  IssueState,
} from './types.ts';

/** Frozen runtime enum-object for governance check outcome statuses (`PASS` / `FAIL` / `WARN` / `SKIP`). */
export const CHECK_STATUS = /*#__PURE__*/ Object.freeze({
  PASS: 'PASS',
  FAIL: 'FAIL',
  WARN: 'WARN',
  SKIP: 'SKIP',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `CheckStatus`. */
export const isCheckStatus: (value: unknown) => value is CheckStatus =
  createEnumGuard(CHECK_STATUS);

/** Frozen runtime enum-object for governance invariant rollout/ratchet modes. */
export const INVARIANT_RATCHET_MODE = /*#__PURE__*/ Object.freeze({
  OFF: 'off',
  WARN: 'warn',
  ERROR: 'error',
} as const);

/** Canonical alias for `INVARIANT_RATCHET_MODE` used across lint rule configurations. */
export const LINT_MODE = INVARIANT_RATCHET_MODE;

/** Runtime type guard validating whether an unknown value is a canonical `InvariantRatchetMode`. */
export const isInvariantRatchetMode = (value: unknown): value is InvariantRatchetMode =>
  typeof value === 'string' &&
  (value === INVARIANT_RATCHET_MODE.OFF ||
    value === INVARIANT_RATCHET_MODE.WARN ||
    value === INVARIANT_RATCHET_MODE.ERROR);

/** Frozen runtime enum-object for enforcement severity (`off` / `warn` / `enforce`). */
export const ENFORCEMENT_SEVERITY = /*#__PURE__*/ Object.freeze({
  OFF: 'off',
  WARN: 'warn',
  ENFORCE: 'enforce',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `EnforcementSeverity`. */
export const isEnforcementSeverity: (value: unknown) => value is EnforcementSeverity =
  createEnumGuard(ENFORCEMENT_SEVERITY);

/** Frozen runtime enum-object for context and workspace validation finding severities. */
export const FINDING_SEVERITY = /*#__PURE__*/ Object.freeze({
  ERROR: 'error',
  WARNING: 'warning',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `FindingSeverity`. */
export const isFindingSeverity: (value: unknown) => value is FindingSeverity =
  createEnumGuard(FINDING_SEVERITY);

/** Frozen runtime enum-object for closed-world issue lifecycle states (`OPEN` / `CLOSED`). */
export const ISSUE_STATE = /*#__PURE__*/ Object.freeze({
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `IssueState`. */
export const isIssueState: (value: unknown) => value is IssueState =
  createEnumGuard(ISSUE_STATE);

/** Frozen runtime enum-object for RFC-007 canonical agentic/MCP task classes. */
export const AGENTIC_TASK_CLASS = /*#__PURE__*/ Object.freeze({
  READ_ONLY_AUDIT: 'read-only-audit',
  DOCS_ONLY: 'docs-only',
  CODE_AND_UNIT_TEST: 'code-and-unit-test',
  UI_SURFACE: 'ui-surface',
  CLOUD_IAM_OR_CI: 'cloud-iam-or-ci',
  RELEASE_OR_INCIDENT: 'release-or-incident',
} as const);

/** Canonical ordered list of RFC-007 task classes. */
export const CANONICAL_TASK_CLASSES: readonly AgenticTaskClass[] = Object.freeze(
  Object.values(AGENTIC_TASK_CLASS),
);

/** Runtime type guard validating whether an unknown value is a canonical `AgenticTaskClass`. */
export const isAgenticTaskClass: (value: unknown) => value is AgenticTaskClass =
  createEnumGuard(AGENTIC_TASK_CLASS);

/** Default retry/settle delay in milliseconds shared across governance and deploy tooling. */
export const DEFAULT_RETRY_DELAY_MS = 250;

/** Default timeout/TTL duration in seconds shared across governance, k8s-paas, and deploy tooling. */
export const DEFAULT_TIMEOUT_SECONDS = 300;

/** Fallback semantic version string when package metadata omits a version. */
export const FALLBACK_SEMVER = '0.0.0';
