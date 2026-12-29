import { spawnSync } from 'node:child_process';

import type {
  GhCommandRunner,
  WatchChecksOptions,
  WatchChecksResult,
} from './types.ts';
import {
  collectFailedLogs,
  compactFailedLog,
  extractMetadataHints,
} from './watchDiagnostics.ts';
import { runAdaptivePollLoop, runBlockingWatch } from './watchPollRunner.ts';

export { compactFailedLog };

const METADATA_CHECK_PATTERN = /(?:check-changeset|check-pr|pr-quality-and-security-gate|pr policy|ticket-sync)/i;

/** Default `gh` runner using the authenticated local CLI. */
export const createGhCommandRunner = (): GhCommandRunner => (args) => {
  const res = spawnSync('gh', [...args], { encoding: 'utf8' });
  return {
    exitCode: typeof res.status === 'number' ? res.status : 1,
    stdout: res.stdout ?? '',
    stderr: res.stderr ?? (res.error ? res.error.message : ''),
  };
};

/**
 * Watches PR checks with optional fail-fast short-circuiting and adaptive poll decay (`--adaptive`),
 * snapshots sibling checks, fetches compact failed-step logs, and classifies metadata vs code failures.
 */
export const watchPullRequestChecks = async (options: WatchChecksOptions): Promise<WatchChecksResult> => {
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
};
