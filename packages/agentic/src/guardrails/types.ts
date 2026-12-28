/** Normalized tool action classification enforced by the pre-edit approval guard. */
export type GuardActionKind = 'read' | 'write' | 'edit' | 'delete' | 'rename' | 'execute';

/** Binary outcome of a pre-edit approval guard evaluation. */
export type GuardDecision = 'allow' | 'deny';

/** Prompt intent classification distinguishing read-only questions from execution requests. */
export type PromptIntent = 'read-only-question' | 'execution-request' | 'unknown';

/** Out-of-git protected surface category detected from a target path. */
export type OutOfGitCategory = 'handoff' | 'memory-context' | 'prompt-adapter' | 'skill' | 'hook' | 'config';

/** Deterministic reason codes emitted by `evaluatePreEditApproval`. */
export type ApprovalDecisionCode =
  | 'READ_ONLY_TOOL'
  | 'READ_ONLY_SHELL_COMMAND'
  | 'MALFORMED_PAYLOAD_FAIL_OPEN'
  | 'APPROVED_SCOPED_MUTATION'
  | 'READ_ONLY_QUESTION_BLOCKS_MUTATION'
  | 'APPROVAL_REQUIRED'
  | 'APPROVAL_REJECTED'
  | 'APPROVAL_EXPIRED'
  | 'APPROVAL_ALREADY_USED'
  | 'APPROVAL_ACTION_MISMATCH'
  | 'APPROVAL_PATH_MISMATCH'
  | 'APPROVAL_STALE_TARGET_HASH'
  | 'MISSING_MUTATION_TARGET';

/** Explicit scoped approval bound to exact actions, paths, and optional before-hashes. */
export interface ScopedApprovalScope {
  readonly actions: readonly GuardActionKind[];
  readonly paths: readonly string[];
  readonly expectedTargetHashes?: Readonly<Record<string, string>>;
}

/** Explicit approval token authorizing a bounded set of state-changing operations. */
export interface ScopedApprovalToken {
  readonly approved: boolean;
  readonly approver: string;
  readonly approvedAt: string;
  readonly expiresAt?: string;
  readonly rejected?: boolean;
  readonly used?: boolean;
  readonly scope: ScopedApprovalScope;
  readonly note?: string;
}

/** Input payload inspected before executing a tool call. */
export interface PreEditGuardInput {
  readonly toolName: string;
  readonly action?: GuardActionKind;
  readonly targetPaths?: readonly string[];
  readonly command?: string;
  readonly promptText?: string;
  readonly approval?: ScopedApprovalToken;
  readonly currentTargetHashes?: Readonly<Record<string, string>>;
  readonly afterTargetHashes?: Readonly<Record<string, string>>;
  readonly now?: string | Date;
}

/** Plan/diff preview guidance returned when a read-only question or unapproved edit is blocked. */
export interface ProposedDiffPreview {
  readonly paths: readonly string[];
  readonly summary: string;
  readonly risk: 'high' | 'medium' | 'low';
}

/** Auditable record emitted for every pre-edit approval decision. */
export interface ApprovalAuditEntry {
  readonly timestamp: string;
  readonly decision: GuardDecision;
  readonly code: ApprovalDecisionCode;
  readonly toolName: string;
  readonly action: GuardActionKind;
  readonly targetPaths: readonly string[];
  readonly protectedOutOfGit: boolean;
  readonly protectedCategories: readonly OutOfGitCategory[];
  readonly approver: string | null;
  readonly beforeHashes?: Readonly<Record<string, string>>;
  readonly afterHashes?: Readonly<Record<string, string>>;
  readonly reason: string;
}

/** Deterministic evaluation result returned by `evaluatePreEditApproval`. */
export interface PreEditGuardResult {
  readonly allowed: boolean;
  readonly decision: GuardDecision;
  readonly code: ApprovalDecisionCode;
  readonly malformedPayload: boolean;
  readonly promptIntent: PromptIntent;
  readonly protectedOutOfGit: boolean;
  readonly protectedCategories: readonly OutOfGitCategory[];
  readonly reason: string;
  readonly proposedPreview?: ProposedDiffPreview;
  readonly auditEntry: ApprovalAuditEntry;
}
