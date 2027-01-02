import {
  computeAdaptivePollDelayMs,
  isFailedCheckBucket,
  isPendingCheckBucket,
  resolveAdaptivePollConfig,
} from './adaptivePoll.ts';
import type { PrCheckSnapshot, WatchChecksOptions } from './types.ts';
import { parseChecks } from './watchDiagnostics.ts';

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Normalized check poll outcome returned by adaptive or blocking `gh pr checks` runners. */
export interface WatchOutcome {
  readonly ok: boolean;
  readonly checks: readonly PrCheckSnapshot[];
  readonly failedChecks: readonly PrCheckSnapshot[];
  readonly stderr: string;
  readonly stdout: string;
  readonly exitCode: number;
  readonly pollCount?: number;
}

export const runAdaptivePollLoop = async (options: WatchChecksOptions): Promise<WatchOutcome> => {
  const { repo, pr, failFast, runner } = options;
  const cfg = resolveAdaptivePollConfig(options.pollConfig);
  const now = options.now ?? (() => Date.now());
  const sleep = options.sleep ?? defaultSleep;
  const startedAt = now();
  let pollCount = 0;

  while (true) {
    pollCount += 1;
    const snap = await runner([
      'pr',
      'checks',
      String(pr),
      '-R',
      repo,
      '--json',
      'name,bucket,link,workflow',
    ]);
    if (snap.exitCode !== 0) {
      return {
        ok: false,
        checks: [],
        failedChecks: [],
        stderr: snap.stderr,
        stdout: snap.stdout,
        exitCode: snap.exitCode,
        pollCount,
      };
    }

    const checks = parseChecks(snap.stdout);
    const failedChecks = checks.filter((check) => isFailedCheckBucket(check.bucket));
    const pendingCount = checks.filter((check) => isPendingCheckBucket(check.bucket)).length;

    if (failFast && failedChecks.length > 0) {
      return {
        ok: false,
        checks,
        failedChecks,
        stderr: snap.stderr,
        stdout: snap.stdout,
        exitCode: 1,
        pollCount,
      };
    }
    if (checks.length > 0 && pendingCount === 0) {
      return {
        ok: failedChecks.length === 0,
        checks,
        failedChecks,
        stderr: snap.stderr,
        stdout: snap.stdout,
        exitCode: failedChecks.length === 0 ? 0 : 1,
        pollCount,
      };
    }
    if (pollCount >= cfg.maxPolls) {
      return {
        ok: false,
        checks,
        failedChecks,
        stderr: `Adaptive poll budget exceeded after ${pollCount} polls`,
        stdout: '',
        exitCode: 1,
        pollCount,
      };
    }

    await sleep(computeAdaptivePollDelayMs(Math.max(0, now() - startedAt), pendingCount, cfg));
  }
};

export const runBlockingWatch = async (options: WatchChecksOptions): Promise<WatchOutcome> => {
  const { repo, pr, failFast, runner } = options;
  const watchArgs = [
    'pr',
    'checks',
    String(pr),
    '-R',
    repo,
    '--watch',
  ];
  if (failFast) watchArgs.push('--fail-fast');

  const watchRes = await runner(watchArgs);
  const snapshotRes = await runner([
    'pr',
    'checks',
    String(pr),
    '-R',
    repo,
    '--json',
    'name,bucket,link,workflow',
  ]);

  const checks = snapshotRes.exitCode === 0 ? parseChecks(snapshotRes.stdout) : [];
  const failedChecks = checks.filter((check) => isFailedCheckBucket(check.bucket));

  return {
    ok: watchRes.exitCode === 0 && failedChecks.length === 0,
    checks,
    failedChecks,
    stdout: watchRes.stdout,
    stderr: watchRes.stderr,
    exitCode: watchRes.exitCode,
  };
};
