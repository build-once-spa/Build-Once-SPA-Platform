/** Frozen closed-world map of Kubernetes Server-Side Apply outcomes. */
export const K8S_SSA_APPLY_STATUS = Object.freeze({
  APPLIED: 'applied',
  UNCHANGED: 'unchanged',
  CONFLICT: 'conflict',
  ERROR: 'error',
} as const);

const K8S_SSA_APPLY_STATUS_SET: ReadonlySet<string> = new Set(Object.values(K8S_SSA_APPLY_STATUS));

/** Transport-level status for a single-resource SSA apply call. */
export type K8sSsaApplyStatus = (typeof K8S_SSA_APPLY_STATUS)[keyof typeof K8S_SSA_APPLY_STATUS];

/** Runtime type guard for `K8sSsaApplyStatus`. */
export const isK8sSsaApplyStatus = (value: unknown): value is K8sSsaApplyStatus =>
  typeof value === 'string' && K8S_SSA_APPLY_STATUS_SET.has(value);

/** Frozen closed-world map of SSA execution phases. */
export const SSA_EXECUTION_PHASE = Object.freeze({
  DRY_RUN: 'dry-run',
  APPLY: 'apply',
} as const);

const SSA_EXECUTION_PHASE_SET: ReadonlySet<string> = new Set(Object.values(SSA_EXECUTION_PHASE));

/** Execution phase for an SSA resource report entry. */
export type SsaExecutionPhase = (typeof SSA_EXECUTION_PHASE)[keyof typeof SSA_EXECUTION_PHASE];

/** Runtime type guard for `SsaExecutionPhase`. */
export const isSsaExecutionPhase = (value: unknown): value is SsaExecutionPhase =>
  typeof value === 'string' && SSA_EXECUTION_PHASE_SET.has(value);
