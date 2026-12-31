import type { CiCompletenessReport, ObservedCheckRun } from '#pr/ciCompleteness/types.ts';
import type { PR_MERGEABLE_STATE, WATCH_CI_VERDICT } from './enums.ts';

/** Derived union type for `WATCH_CI_VERDICT`. */
export type WatchCiVerdict = (typeof WATCH_CI_VERDICT)[keyof typeof WATCH_CI_VERDICT];

/** Derived union type for `PR_MERGEABLE_STATE`. */
export type PrMergeableState = (typeof PR_MERGEABLE_STATE)[keyof typeof PR_MERGEABLE_STATE];

/** Repository (and optional PR number) target monitored by `watch-ci`. */
export interface WatchCiRepoTarget {
  readonly owner: string;
  readonly repo: string;
  readonly prNumber?: number;
}

/** Normalized remote pull request state snapshot from a single poll. */
export interface WatchedPrSnapshot {
  readonly owner: string;
  readonly repo: string;
  readonly prNumber: number;
  readonly title?: string;
  readonly url?: string;
  readonly headRefOid: string;
  readonly mergeable: PrMergeableState;
  readonly checks: readonly ObservedCheckRun[];
}

/** Trailing log lines extracted for a failed check-run job. */
export interface FailedJobLogSnippet {
  readonly jobName: string;
  readonly detailsUrl?: string;
  readonly jobId?: string;
  readonly tailLines: readonly string[];
  readonly error?: string;
}

/** Evaluated status for a single pull request in a `watch-ci` report. */
export interface WatchCiPrResult {
  readonly owner: string;
  readonly repo: string;
  readonly prNumber: number;
  readonly title?: string;
  readonly url?: string;
  readonly headRefOid: string;
  readonly mergeable: PrMergeableState;
  readonly completeness: CiCompletenessReport;
  readonly verdict: WatchCiVerdict;
  readonly failedJobs: readonly FailedJobLogSnippet[];
}

/** Final aggregated report emitted by `runWatchCiLoop`. */
export interface WatchCiReport {
  readonly ok: boolean;
  readonly verdict: WatchCiVerdict;
  readonly polls: number;
  readonly elapsedMs: number;
  readonly prs: readonly WatchCiPrResult[];
  readonly message: string;
}

/** Timing, check expectation, and fail-fast policy for `watch-ci`. */
export interface WatchCiPolicy {
  readonly expectedChecks: readonly string[];
  readonly failFast: boolean;
  readonly timeoutMs: number;
  readonly initialIntervalMs: number;
  readonly maxIntervalMs: number;
  readonly logTailLines: number;
}

/** Injectable remote transport for querying open PRs and failed job logs. */
export interface WatchCiTransport {
  readonly fetchOpenPrs: (targets: readonly WatchCiRepoTarget[]) => Promise<readonly WatchedPrSnapshot[]>;
  readonly fetchFailedJobLog?: (
    owner: string,
    repo: string,
    jobId: string,
    tailLines: number,
  ) => Promise<readonly string[]>;
}
