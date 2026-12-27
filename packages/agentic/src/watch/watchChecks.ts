import { spawnSync } from 'node:child_process';

import {
  computeAdaptivePollDelayMs,
  isFailedCheckBucket,
  isPendingCheckBucket,
  resolveAdaptivePollConfig,
} from './adaptivePoll.ts';
import type {
  GhCommandRunner,
  PrCheckSnapshot,
  WatchChecksOptions,
  WatchChecksResult,
} from './watchTypes.ts';

const METADATA_CHECK_PATTERN = /(?:check-changeset|check-pr|pr-quality-and-security-gate|ticket-sync)/i;
const METADATA_HINT_PATTERN = /(?:missing|required|checklist|section|ticket|changeset|label|title|linked issue)/i;
const ANSI_PATTERN = /\u001b\[[0-9;]*m/g;

/** Default `gh` runner using the authenticated local CLI. */
export const createGhCommandRunner = (): GhCommandRunner => (args) => {
  const res = spawnSync('gh', [...args], { encoding: 'utf8' });
  return {
    exitCode: typeof res.status === 'number' ? res.status : 1,
    stdout: res.stdout ?? '',
    stderr: res.stderr ?? (res.error ? res.error.message : ''),
  };
};

/** Strips ANSI codes, normalizes whitespace, and truncates failed logs to a compact tail. */
export function compactFailedLog(raw: string, maxLines = 30, maxLineLength = 200): string {
  const lines = raw
    .replace(ANSI_PATTERN, '')
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\s+/g, ' '))
    .filter((line) => line.length > 0);
  return lines
    .slice(-Math.max(1, maxLines))
    .map((line) => (line.length > maxLineLength ? `${line.slice(0, maxLineLength - 1)}…` : line))
    .join('\n');
}

function extractRunIds(checks: readonly PrCheckSnapshot[]): readonly string[] {
  const ids: string[] = [];
  for (const check of checks) {
    const match = check.link?.match(/\/actions\/runs\/(\d+)/);
    if (match?.[1] && !ids.includes(match[1])) ids.push(match[1]);
  }
  return ids;
}

function parseChecks(stdout: string): readonly PrCheckSnapshot[] {
  const trimmed = stdout.trim();
  if (!trimmed.startsWith('[')) return [];
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is PrCheckSnapshot => {
      if (!item || typeof item !== 'object') return false;
      const candidate = item as { name?: unknown; bucket?: unknown; link?: unknown; workflow?: unknown };
      return typeof candidate.name === 'string' && typeof candidate.bucket === 'string'
        && (candidate.link === undefined || typeof candidate.link === 'string')
        && (candidate.workflow === undefined || typeof candidate.workflow === 'string');
    });
  } catch {
    return [];
  }
}

function extractMetadataHints(raw: string): string {
  const lines = raw
    .replace(ANSI_PATTERN, '')
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\s+/g, ' '))
    .filter((line) => line.length > 0 && METADATA_HINT_PATTERN.test(line));
  const compact = lines
    .slice(-8)
    .map((line) => (line.length > 200 ? `${line.slice(0, 199)}…` : line))
    .join('\n');
  return compact;
}

async function collectFailedLogs(
  runner: GhCommandRunner,
  failedChecks: readonly PrCheckSnapshot[],
  watchStdout: string,
  watchStderr: string,
): Promise<string> {
  const chunks: string[] = [];
  for (const runId of extractRunIds(failedChecks).slice(0, 2)) {
    const logRes = await runner(['run', 'view', runId, '--log-failed']);
    if (logRes.stdout.trim()) chunks.push(logRes.stdout);
    if (logRes.stderr.trim()) chunks.push(logRes.stderr);
  }
  if (chunks.length > 0) return chunks.join('\n');
  return `${watchStdout}\n${watchStderr}`;
}

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function runAdaptivePollLoop(options: WatchChecksOptions): Promise<{
  readonly ok: boolean;
  readonly checks: readonly PrCheckSnapshot[];
  readonly failedChecks: readonly PrCheckSnapshot[];
  readonly stderr: string;
  readonly stdout: string;
  readonly exitCode: number;
  readonly pollCount: number;
}> {
  const { repo, pr, failFast, runner } = options;
  const cfg = resolveAdaptivePollConfig(options.pollConfig);
  const now = options.now ?? (() => Date.now());
  const sleep = options.sleep ?? defaultSleep;
  const startedAt = now();
  let pollCount = 0;

  while (true) {
    pollCount += 1;
    const snap = await runner(['pr', 'checks', String(pr), '-R', repo, '--json', 'name,bucket,link,workflow']);
    if (snap.exitCode !== 0) {
      return { ok: false, checks: [], failedChecks: [], stderr: snap.stderr, stdout: snap.stdout, exitCode: snap.exitCode, pollCount };
    }

    const checks = parseChecks(snap.stdout);
    const failedChecks = checks.filter((check) => isFailedCheckBucket(check.bucket));
    const pendingCount = checks.filter((check) => isPendingCheckBucket(check.bucket)).length;

    if (failFast && failedChecks.length > 0) {
      return { ok: false, checks, failedChecks, stderr: snap.stderr, stdout: snap.stdout, exitCode: 1, pollCount };
    }
    if (checks.length > 0 && pendingCount === 0) {
      return { ok: failedChecks.length === 0, checks, failedChecks, stderr: snap.stderr, stdout: snap.stdout, exitCode: failedChecks.length === 0 ? 0 : 1, pollCount };
    }
    if (pollCount >= cfg.maxPolls) {
      return { ok: false, checks, failedChecks, stderr: `Adaptive poll budget exceeded after ${pollCount} polls`, stdout: '', exitCode: 1, pollCount };
    }
    await sleep(computeAdaptivePollDelayMs(Math.max(0, now() - startedAt), pendingCount, cfg));
  }
}

async function runBlockingWatch(options: WatchChecksOptions) {
  const { repo, pr, failFast, runner } = options;
  const watchArgs = ['pr', 'checks', String(pr), '-R', repo, '--watch'];
  if (failFast) watchArgs.push('--fail-fast');

  const watchRes = await runner(watchArgs);
  const snapshotRes = await runner(['pr', 'checks', String(pr), '-R', repo, '--json', 'name,bucket,link,workflow']);
  const checks = snapshotRes.exitCode === 0 ? parseChecks(snapshotRes.stdout) : [];
  const failedChecks = checks.filter((check) => isFailedCheckBucket(check.bucket));

  return {
    ok: watchRes.exitCode === 0 && failedChecks.length === 0,
    checks,
    failedChecks,
    stdout: watchRes.stdout,
    stderr: watchRes.stderr,
    exitCode: watchRes.exitCode,
    pollCount: undefined as number | undefined,
  };
}

/**
 * Watches PR checks with optional fail-fast short-circuiting and adaptive poll decay (`--adaptive`),
 * snapshots sibling checks, fetches compact failed-step logs, and classifies metadata vs code failures.
 */
export async function watchPullRequestChecks(options: WatchChecksOptions): Promise<WatchChecksResult> {
  const { repo, pr, failFast, runner, adaptive } = options;
  const outcome = adaptive ? await runAdaptivePollLoop(options) : await runBlockingWatch(options);
  const { ok, checks, failedChecks, stdout: watchStdout, stderr: watchStderr, exitCode: watchExitCode, pollCount } =
    outcome;

  if (ok) {
    return {
      ok: true,
      repo,
      pr,
      failFast,
      classification: 'pass',
      checks,
      failedChecks: [],
      diagnostics: '',
      message: `All ${checks.length} check(s) passed for ${repo}#${pr}.`,
      ...(pollCount === undefined ? {} : { pollCount }),
    };
  }

  const rawLogs = await collectFailedLogs(runner, failedChecks, watchStdout, watchStderr);
  const metadataOnly = failedChecks.length > 0 && failedChecks.every((check) => METADATA_CHECK_PATTERN.test(check.name));
  const fallbackLog = rawLogs.trim() || watchStderr.trim() || watchStdout.trim() || `gh exited with code ${watchExitCode}`;

  const diagnostics = metadataOnly
    ? (extractMetadataHints(rawLogs) || compactFailedLog(fallbackLog, 20, 200))
    : compactFailedLog(fallbackLog, 30, 200);
  const classification = failedChecks.length === 0 && watchStderr.trim() && !watchStdout.trim()
    ? 'runner-error'
    : metadataOnly
      ? 'metadata-only'
      : 'code-failure';

  const failedNames = failedChecks.map((check) => check.name).join(', ');
  const message = classification === 'metadata-only'
    ? `Metadata-only check failure (${failedNames}); fix PR title/body/labels with gh pr edit, then re-run watch-checks without pushing.`
    : classification === 'code-failure'
      ? `Code/check failure (${failedNames || 'unknown check'}); fix locally, run targeted verification, and push once.`
      : 'Unable to complete PR check watch; inspect gh diagnostics.';

  return {
    ok: false,
    repo,
    pr,
    failFast,
    classification,
    checks,
    failedChecks,
    diagnostics,
    message,
    ...(pollCount === undefined ? {} : { pollCount }),
  };
}
