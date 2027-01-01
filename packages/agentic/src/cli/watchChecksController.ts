import { AGENTIC_DEFAULTS } from '../config/defaults.ts';
import type { WatchChecksResult } from '../watch/types.ts';
import { createGhCommandRunner, watchPullRequestChecks } from '../watch/watchChecks.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

const getStringFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const isPresentFlag = (flags: AgenticCliFlags, key: string): boolean => {
  const value = flags[key];
  return value === true || value === 'true' || value === '1';
};

const formatText = (result: WatchChecksResult, compact: boolean): string => {
  if (result.ok) {
    return compact
      ? `CHECKS PASS ${result.repo}#${result.pr} checks=${result.checks.length}`
      : `Pull request checks for ${result.repo}#${result.pr}: PASS (${result.checks.length} checks)`;
  }

  const failed = result.failedChecks.map((check) => `${check.name}[${check.bucket}]`).join(', ') || AGENTIC_DEFAULTS.unknownValue;
  if (compact) {
    const digest = result.diagnostics ? `\n${result.diagnostics}` : '';
    return `CHECKS FAIL ${result.repo}#${result.pr} classification=${result.classification} failed=${failed}${digest}`;
  }

  const lines = [
    `Pull request checks for ${result.repo}#${result.pr}: FAIL`,
    `Classification: ${result.classification}`,
    `Failed checks: ${failed}`,
    `Action: ${result.message}`,
  ];
  if (result.diagnostics) lines.push('Diagnostics:', result.diagnostics);
  return lines.join('\n');
};

/** Handles `build-once-agentic watch-checks --repo <owner/repo> --pr <N> [--fail-fast] [--adaptive] [--compact] [--json]`. */
export const handleAgenticWatchChecks = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const repo = getStringFlag(event.flags, 'repo');
  const prRaw = getStringFlag(event.flags, 'pr');

  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    return {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: 'Missing or invalid --repo (expected owner/repo).' },
    };
  }

  if (!prRaw || !/^\d+$/.test(prRaw) || Number(prRaw) < 1) {
    return {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: 'Missing or invalid --pr (expected positive PR number).' },
    };
  }

  const failFast = isPresentFlag(event.flags, 'fail-fast');
  const adaptive = isPresentFlag(event.flags, 'adaptive');
  const compact = isPresentFlag(event.flags, 'compact');
  const json = isPresentFlag(event.flags, 'json');

  try {
    const runner = event.services.ghRunner ?? createGhCommandRunner();
    const result = await watchPullRequestChecks({ repo, pr: Number(prRaw), failFast, adaptive, runner });
    const rawText = json ? undefined : formatText(result, compact);

    if (!result.ok) {
      return {
        statusCode: 422,
        ok: false,
        exitCode: 1,
        ...(rawText === undefined ? {} : { rawText }),
        body: { code: 422, type: 'CHECK_FAILURE', message: result.message, data: result },
      };
    }

    return {
      statusCode: 200,
      ok: true,
      exitCode: 0,
      ...(rawText === undefined ? {} : { rawText }),
      body: { code: 200, type: 'OK', message: result.message, data: result },
    };
  } catch (err: unknown) {
    return {
      statusCode: 500,
      ok: false,
      exitCode: 2,
      body: {
        code: 500,
        type: 'RUNNER_ERROR',
        message: err instanceof Error ? err.message : String(err),
      },
    };
  }
};
