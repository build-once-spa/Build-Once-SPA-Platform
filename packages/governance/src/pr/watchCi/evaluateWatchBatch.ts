import { CI_COMPLETENESS_STATE } from '#pr/ciCompleteness/enums.ts';
import { evaluateCiCompleteness } from '#pr/ciCompleteness/evaluateCiCompleteness.ts';
import { PR_MERGEABLE_STATE, WATCH_CI_VERDICT } from './enums.ts';
import type { WatchCiPrResult, WatchCiVerdict, WatchedPrSnapshot } from './types.ts';

/** Input to `evaluateWatchBatch`. */
export interface EvaluateWatchBatchInput {
  readonly prs: readonly WatchedPrSnapshot[];
  readonly expectedChecks: readonly string[];
  readonly failFast: boolean;
}

/** Deterministic evaluation result for a single poll batch. */
export interface EvaluateWatchBatchResult {
  readonly ok: boolean;
  readonly verdict: WatchCiVerdict;
  readonly shouldExit: boolean;
  readonly prResults: readonly WatchCiPrResult[];
  readonly fingerprint: string;
}

const BACKOFF_MULTIPLIER = 1.5;

const resolvePrVerdict = (
  mergeable: WatchedPrSnapshot['mergeable'],
  completenessState: string,
): WatchCiVerdict => {
  if (mergeable === PR_MERGEABLE_STATE.CONFLICTING) return WATCH_CI_VERDICT.CONFLICTING;
  if (completenessState === CI_COMPLETENESS_STATE.FAILED || completenessState === CI_COMPLETENESS_STATE.SHA_MISMATCH) {
    return WATCH_CI_VERDICT.FAILED;
  }
  if (completenessState === CI_COMPLETENESS_STATE.COMPLETE_PASS) {
    return WATCH_CI_VERDICT.ALL_GREEN;
  }
  return WATCH_CI_VERDICT.TIMED_OUT;
};

const isPendingCompletenessState = (state: string): boolean =>
  state === CI_COMPLETENESS_STATE.PENDING || state === CI_COMPLETENESS_STATE.MISSING_EXPECTED;

const buildPrFingerprint = (result: WatchCiPrResult): string =>
  [
    `${result.owner}/${result.repo}#${result.prNumber}`,
    result.headRefOid,
    result.mergeable,
    result.completeness.state,
    String(result.completeness.completedCount),
    result.completeness.failedChecks.join(','),
    result.completeness.pendingChecks.join(','),
  ].join(':');

/** Evaluates a batch of PR snapshots against `evaluateCiCompleteness` and mergeability. */
export const evaluateWatchBatch = (input: EvaluateWatchBatchInput): EvaluateWatchBatchResult => {
  if (input.prs.length === 0) {
    return {
      ok: true,
      verdict: WATCH_CI_VERDICT.NO_OPEN_PRS,
      shouldExit: true,
      prResults: [],
      fingerprint: 'NO_OPEN_PRS',
    };
  }

  const prResults: WatchCiPrResult[] = input.prs.map((pr) => {
    const completeness = evaluateCiCompleteness({
      expectedHeadSha: pr.headRefOid,
      expectedChecks: input.expectedChecks,
      observedChecks: pr.checks,
    });
    return {
      owner: pr.owner,
      repo: pr.repo,
      prNumber: pr.prNumber,
      ...(pr.title === undefined ? {} : { title: pr.title }),
      ...(pr.url === undefined ? {} : { url: pr.url }),
      headRefOid: pr.headRefOid,
      mergeable: pr.mergeable,
      completeness,
      verdict: resolvePrVerdict(pr.mergeable, completeness.state),
      failedJobs: [],
    };
  });

  const hasFailed = prResults.some((item) => item.verdict === WATCH_CI_VERDICT.FAILED);
  const hasConflicting = prResults.some((item) => item.verdict === WATCH_CI_VERDICT.CONFLICTING);
  const hasPending = prResults.some(
    (item) => item.verdict === WATCH_CI_VERDICT.TIMED_OUT && isPendingCompletenessState(item.completeness.state),
  );

  let verdict: WatchCiVerdict = WATCH_CI_VERDICT.ALL_GREEN;
  if (hasFailed) verdict = WATCH_CI_VERDICT.FAILED;
  else if (hasConflicting) verdict = WATCH_CI_VERDICT.CONFLICTING;
  else if (hasPending) verdict = WATCH_CI_VERDICT.TIMED_OUT;

  const shouldExit = !hasPending || (input.failFast && (hasFailed || hasConflicting));
  const fingerprint = prResults.map(buildPrFingerprint).sort().join('|');

  return {
    ok: verdict === WATCH_CI_VERDICT.ALL_GREEN,
    verdict,
    shouldExit,
    prResults,
    fingerprint,
  };
};

/** Computes the next poll interval using adaptive backoff on unchanged state and reset on change. */
export const computeNextPollIntervalMs = (
  currentIntervalMs: number,
  changed: boolean,
  initialIntervalMs: number,
  maxIntervalMs: number,
): number => {
  const boundedInitial = Math.max(0, initialIntervalMs);
  const boundedMax = Math.max(boundedInitial, maxIntervalMs);
  if (changed) return boundedInitial;

  const base = currentIntervalMs > 0 ? currentIntervalMs : boundedInitial;
  return Math.min(boundedMax, Math.round(base * BACKOFF_MULTIPLIER));
};
