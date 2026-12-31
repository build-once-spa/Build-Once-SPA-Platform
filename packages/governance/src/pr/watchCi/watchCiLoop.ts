import { WATCH_CI_VERDICT } from './enums.ts';
import { computeNextPollIntervalMs, evaluateWatchBatch } from './evaluateWatchBatch.ts';
import { extractJobIdFromDetailsUrl } from './githubGraphqlTransport.ts';
import type {
  FailedJobLogSnippet,
  WatchCiPolicy,
  WatchCiPrResult,
  WatchCiReport,
  WatchCiRepoTarget,
  WatchCiTransport,
  WatchedPrSnapshot,
} from './types.ts';

/** Optional runtime hooks for `runWatchCiLoop`. */
export interface WatchCiLoopOptions {
  readonly targets: readonly WatchCiRepoTarget[];
  readonly policy: WatchCiPolicy;
  readonly transport: WatchCiTransport;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly now?: () => number;
  readonly onPoll?: (pollNumber: number, verdict: string) => void;
  readonly notify?: (report: WatchCiReport) => void | Promise<void>;
}

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const hydrateFailedJobLogs = async (
  prResults: readonly WatchCiPrResult[],
  snapshots: readonly WatchedPrSnapshot[],
  transport: WatchCiTransport,
  logTailLines: number,
): Promise<WatchCiPrResult[]> => {
  const byKey = new Map<string, WatchedPrSnapshot>();
  for (const snap of snapshots) {
    byKey.set(`${snap.owner}/${snap.repo}#${snap.prNumber}`, snap);
  }

  return Promise.all(
    prResults.map(async (result) => {
      if (result.completeness.failedChecks.length === 0) return result;
      const snap = byKey.get(`${result.owner}/${result.repo}#${result.prNumber}`);
      const failedSet = new Set(result.completeness.failedChecks);
      const matchingChecks = (snap?.checks ?? []).filter((check) => failedSet.has(check.name));

      const failedJobs: FailedJobLogSnippet[] = await Promise.all(
        matchingChecks.map(async (check) => {
          const jobId = check.detailsUrl ? extractJobIdFromDetailsUrl(check.detailsUrl) : undefined;
          let tailLines: readonly string[] = [];
          let error: string | undefined;

          if (jobId && transport.fetchFailedJobLog && logTailLines > 0) {
            try {
              tailLines = await transport.fetchFailedJobLog(result.owner, result.repo, jobId, logTailLines);
            } catch (err) {
              error = err instanceof Error ? err.message : String(err);
            }
          }

          return {
            jobName: check.name,
            ...(check.detailsUrl === undefined ? {} : { detailsUrl: check.detailsUrl }),
            ...(jobId === undefined ? {} : { jobId }),
            tailLines,
            ...(error === undefined ? {} : { error }),
          };
        }),
      );

      return { ...result, failedJobs };
    }),
  );
};

const formatSummaryMessage = (verdict: string, prCount: number, polls: number): string => {
  if (verdict === WATCH_CI_VERDICT.NO_OPEN_PRS) return 'No open PRs found for target repositories.';
  return `watch-ci finished with verdict ${verdict} across ${prCount} PR(s) after ${polls} poll(s).`;
};

/** Executes the reactive adaptive-backoff CI polling loop until terminal verdict or timeout. */
export const runWatchCiLoop = async (options: WatchCiLoopOptions): Promise<WatchCiReport> => {
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? defaultSleep;
  const startMs = now();
  const deadlineMs = startMs + Math.max(0, options.policy.timeoutMs);

  let polls = 0;
  let lastFingerprint = '';
  let currentIntervalMs = Math.max(0, options.policy.initialIntervalMs);

  while (true) {
    polls += 1;
    const snapshots = await options.transport.fetchOpenPrs(options.targets);
    const batch = evaluateWatchBatch({
      prs: snapshots,
      expectedChecks: options.policy.expectedChecks,
      failFast: options.policy.failFast,
    });
    options.onPoll?.(polls, batch.verdict);

    const remainingMs = deadlineMs - now();
    if (batch.shouldExit || remainingMs <= 0) {
      const prs = await hydrateFailedJobLogs(
        batch.prResults,
        snapshots,
        options.transport,
        options.policy.logTailLines,
      );
      const report: WatchCiReport = {
        ok: batch.ok,
        verdict: batch.verdict,
        polls,
        elapsedMs: Math.max(0, now() - startMs),
        prs,
        message: formatSummaryMessage(batch.verdict, prs.length, polls),
      };

      if (options.notify) await options.notify(report);
      return report;
    }

    const changed = polls > 1 && batch.fingerprint !== lastFingerprint;
    lastFingerprint = batch.fingerprint;
    currentIntervalMs = computeNextPollIntervalMs(
      currentIntervalMs,
      changed,
      options.policy.initialIntervalMs,
      options.policy.maxIntervalMs,
    );
    await sleep(Math.min(currentIntervalMs, remainingMs));
  }
};
