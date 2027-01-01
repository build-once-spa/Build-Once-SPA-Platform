/** Frozen closed-world map of Kubernetes namespace lifecycle phases. */
export const K8S_NAMESPACE_PHASE = Object.freeze({
  ACTIVE: 'Active',
  TERMINATING: 'Terminating',
} as const);

const K8S_NAMESPACE_PHASE_SET: ReadonlySet<string> = new Set(Object.values(K8S_NAMESPACE_PHASE));

/** Lifecycle phase of a Kubernetes namespace. */
export type K8sNamespacePhase = (typeof K8S_NAMESPACE_PHASE)[keyof typeof K8S_NAMESPACE_PHASE];

/** Runtime type guard for `K8sNamespacePhase`. */
export const isK8sNamespacePhase = (value: unknown): value is K8sNamespacePhase =>
  typeof value === 'string' && K8S_NAMESPACE_PHASE_SET.has(value);

/** Frozen closed-world map of TTL reaper namespace evaluation actions. */
export const REAPER_DECISION_ACTION = Object.freeze({
  DELETED: 'deleted',
  WOULD_DELETE: 'would-delete',
  ALREADY_TERMINATING: 'already-terminating',
  NOT_FOUND: 'not-found',
  SKIPPED_PROTECTED: 'skipped-protected',
  SKIPPED_NON_PR: 'skipped-non-pr',
  SKIPPED_PR_FILTER: 'skipped-pr-filter',
  SKIPPED_NOT_EXPIRED: 'skipped-not-expired',
  SKIPPED_INVALID_TTL: 'skipped-invalid-ttl',
} as const);

const REAPER_DECISION_ACTION_SET: ReadonlySet<string> = new Set(Object.values(REAPER_DECISION_ACTION));

/** Action taken or skipped for a single evaluated namespace. */
export type ReaperDecisionAction = (typeof REAPER_DECISION_ACTION)[keyof typeof REAPER_DECISION_ACTION];

/** Runtime type guard for `ReaperDecisionAction`. */
export const isReaperDecisionAction = (value: unknown): value is ReaperDecisionAction =>
  typeof value === 'string' && REAPER_DECISION_ACTION_SET.has(value);
