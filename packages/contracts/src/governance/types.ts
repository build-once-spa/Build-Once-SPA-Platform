import type {
  AGENTIC_TASK_CLASS,
  CHECK_STATUS,
  ENFORCEMENT_SEVERITY,
  FINDING_SEVERITY,
  INVARIANT_RATCHET_MODE,
  ISSUE_STATE,
} from './enums.ts';

/** Canonical governance check outcome status (`PASS` / `FAIL` / `WARN` / `SKIP`). */
export type CheckStatus = (typeof CHECK_STATUS)[keyof typeof CHECK_STATUS];

/** Rollout mode for governance invariant checks (`warn` default for safe rollout, `error` ratchet). */
export type InvariantRatchetMode = (typeof INVARIANT_RATCHET_MODE)[keyof typeof INVARIANT_RATCHET_MODE];

/** Alias for `InvariantRatchetMode` used across lint rule configurations. */
export type LintMode = InvariantRatchetMode;

/** Enforcement severity (`off` / `warn` / `enforce`) for placement and inventory audits. */
export type EnforcementSeverity = (typeof ENFORCEMENT_SEVERITY)[keyof typeof ENFORCEMENT_SEVERITY];

/** Severity of a context or workspace validation finding. */
export type FindingSeverity = (typeof FINDING_SEVERITY)[keyof typeof FINDING_SEVERITY];

/** Closed-world issue lifecycle state (`OPEN` / `CLOSED`). */
export type IssueState = (typeof ISSUE_STATE)[keyof typeof ISSUE_STATE];

/** Canonical task class union aligned with RFC-007 §2 and §3. */
export type AgenticTaskClass = (typeof AGENTIC_TASK_CLASS)[keyof typeof AGENTIC_TASK_CLASS];
