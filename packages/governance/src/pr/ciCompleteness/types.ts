import type { CHECK_RUN_CONCLUSION, CHECK_RUN_STATUS } from './checkRunEnums.ts';
import type { CI_COMPLETENESS_STATE } from './enums.ts';

/** Derived union type for `CI_COMPLETENESS_STATE`. */
export type CiCompletenessState = (typeof CI_COMPLETENESS_STATE)[keyof typeof CI_COMPLETENESS_STATE];

/** Derived union type for `CHECK_RUN_STATUS`. */
export type CheckRunStatus = (typeof CHECK_RUN_STATUS)[keyof typeof CHECK_RUN_STATUS];

/** Derived union type for `CHECK_RUN_CONCLUSION`. */
export type CheckRunConclusion = (typeof CHECK_RUN_CONCLUSION)[keyof typeof CHECK_RUN_CONCLUSION];

/** Normalized remote check-run observation bound to a commit SHA. */
export interface ObservedCheckRun {
  readonly name: string;
  readonly headSha: string;
  readonly status: CheckRunStatus;
  readonly conclusion?: CheckRunConclusion | null;
  readonly detailsUrl?: string;
}

/** Input payload evaluated by `evaluateCiCompleteness`. */
export interface CiCompletenessInput {
  readonly expectedHeadSha: string;
  readonly expectedChecks: readonly string[];
  readonly observedChecks: readonly ObservedCheckRun[];
}

/** Deterministic verdict returned by `evaluateCiCompleteness`. */
export interface CiCompletenessReport {
  readonly ok: boolean;
  readonly state: CiCompletenessState;
  readonly expectedHeadSha: string;
  readonly matchedHeadShaCount: number;
  readonly staleHeadShaCount: number;
  readonly completedCount: number;
  readonly expectedCount: number;
  readonly totalObservedCount: number;
  readonly missingExpectedChecks: readonly string[];
  readonly pendingChecks: readonly string[];
  readonly failedChecks: readonly string[];
  readonly message: string;
}
