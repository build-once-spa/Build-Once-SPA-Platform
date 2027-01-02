import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { POLICY_VERDICT } from '#agentic/constants/policyVerdicts';
import { AGENTIC_HOOK_KINDS, isAgenticHookKind, runAgenticHook } from '#agentic/hooks/hookRunner';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import { CLI_RESPONSE_TYPES } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';
import {
  formatHookReport,
  getHookFlag,
  parseCountersOverride,
  parseNonNegHookFlag,
} from './hooks/hooksControllerHelpers.ts';

const SUBCOMMANDS = ['run', 'check'] as const;

const hooksUsageErr = (message: string): AgenticCliResponse => ({
  statusCode: HTTP_STATUS.BAD_REQUEST,
  ok: false,
  exitCode: 2,
  body: {
    code: HTTP_STATUS.BAD_REQUEST,
    type: CLI_RESPONSE_TYPES.USAGE_ERROR,
    message,
  },
});

/** Handles `build-once-agentic hooks <run|check> [--kind <pre-commit|pre-push|pre-tool|pr-check>] [flags]`. */
export const handleAgenticHooks = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return hooksUsageErr(`Usage: build-once-agentic hooks <${SUBCOMMANDS.join('|')}> --kind <${AGENTIC_HOOK_KINDS.join('|')}> [flags]`);
  }

  const kindRaw = getHookFlag(event.flags, 'kind') ?? (sub === 'check' ? 'pre-commit' : undefined);
  if (!kindRaw || !isAgenticHookKind(kindRaw)) {
    return hooksUsageErr(`Missing or invalid --kind "${kindRaw ?? ''}". Expected one of: ${AGENTIC_HOOK_KINDS.join(', ')}.`);
  }

  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);
  const rootArg = getHookFlag(event.flags, AGENTIC_CLI_FLAGS.ROOT);
  const rootDir = rootArg ? path.resolve(event.cwd, rootArg) : event.cwd;

  const toolName = getHookFlag(event.flags, 'tool');
  const statePath = getHookFlag(event.flags, 'state');
  const stagedRaw = getHookFlag(event.flags, 'staged-files');
  const commitMessage = getHookFlag(event.flags, 'commit-msg');

  const handoffPath = getHookFlag(event.flags, 'handoff') ?? getHookFlag(event.flags, 'file');
  const maxLagMinutes = parseNonNegHookFlag(event.flags, 'max-lag-minutes');
  const strict = Boolean(event.flags['strict']);
  const handoffLedger = handoffPath !== undefined || maxLagMinutes !== undefined || strict
    ? {
      ...(handoffPath === undefined ? {} : { handoffPath }),
      ...(maxLagMinutes === undefined ? {} : { maxLagMinutes }),
      ...(strict ? { strict: true } : {}),
    }
    : undefined;

  try {
    const counters = parseCountersOverride(event.flags);
    const report = await runAgenticHook({
      kind: kindRaw,
      rootDir,
      ...(toolName === undefined ? {} : { toolName }),
      ...(counters === undefined ? {} : { counters }),
      ...(statePath === undefined ? {} : { statePath }),
      ...(stagedRaw === undefined ? {} : { stagedFiles: stagedRaw.split(',').map((s) => s.trim()).filter(Boolean) }),
      ...(commitMessage === undefined ? {} : { commitMessage }),
      ...(handoffLedger === undefined ? {} : { handoffLedger }),
    });

    const rawText = json ? undefined : formatHookReport(report, compact);
    if (!report.ok) {
      const blocked = report.circuitBreaker?.decision === POLICY_VERDICT.BLOCK;
      const statusCode = blocked ? HTTP_STATUS.TOO_MANY_REQUESTS : HTTP_STATUS.UNPROCESSABLE_ENTITY;
      const type = blocked ? 'EFFICIENCY_THRESHOLD_EXCEEDED' : 'HOOK_FAILED';
      const message = blocked
        ? (report.circuitBreaker?.stopAndAskPrompt ?? 'Efficiency threshold exceeded.')
        : `Agentic hook "${kindRaw}" failed with ${report.findings.length} finding(s).`;

      return {
        statusCode,
        ok: false,
        exitCode: report.exitCode,
        ...(rawText === undefined ? {} : { rawText }),
        body: {
          code: statusCode,
          type,
          message,
          data: report,
        },
      };
    }

    return {
      statusCode: HTTP_STATUS.OK,
      ok: true,
      exitCode: 0,
      ...(rawText === undefined ? {} : { rawText }),
      body: {
        code: HTTP_STATUS.OK,
        type: CLI_RESPONSE_TYPES.OK,
        message: `Agentic hook "${kindRaw}" passed.`,
        data: report,
      },
    };
  } catch (err: unknown) {
    return hooksUsageErr(err instanceof Error ? err.message : String(err));
  }
};
