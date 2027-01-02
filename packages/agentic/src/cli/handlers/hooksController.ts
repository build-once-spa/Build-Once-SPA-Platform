import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import type { EfficiencyCounters } from '#agentic/budget/types';
import { AGENTIC_HOOK_KINDS, isAgenticHookKind, runAgenticHook } from '#agentic/hooks/hookRunner';
import type { AgenticHookReport } from '#agentic/hooks/types';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const SUBCOMMANDS = ['run', 'check'] as const;

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const parseNonNegFlag = (flags: AgenticCliFlags, ...keys: string[]): number | undefined => {
  for (const key of keys) {
    const raw = getFlag(flags, key);
    if (raw === undefined) continue;
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) {
      throw new Error(`Invalid --${key} "${raw}" (expected non-negative finite number).`);
    }
    return num;
  }
  return undefined;
};

const parseCountersOverride = (flags: AgenticCliFlags): EfficiencyCounters | undefined => {
  const tokens = parseNonNegFlag(flags, 'tokens');
  const usd = parseNonNegFlag(flags, 'usd');
  const transcriptBytes = parseNonNegFlag(flags, 'transcript-bytes');
  const toolCalls = parseNonNegFlag(flags, 'calls', 'tool-calls');
  const consecutiveRetries = parseNonNegFlag(flags, 'retries', 'consecutive-retries');
  const subagentSpawns = parseNonNegFlag(flags, 'spawns', 'subagent-spawns');

  if (
    tokens === undefined
    && usd === undefined
    && transcriptBytes === undefined
    && toolCalls === undefined
    && consecutiveRetries === undefined
    && subagentSpawns === undefined
  ) {
    return undefined;
  }

  return {
    ...(tokens === undefined ? {} : { tokens }),
    ...(usd === undefined ? {} : { usd }),
    ...(transcriptBytes === undefined ? {} : { transcriptBytes }),
    ...(toolCalls === undefined ? {} : { toolCalls }),
    ...(consecutiveRetries === undefined ? {} : { consecutiveRetries }),
    ...(subagentSpawns === undefined ? {} : { subagentSpawns }),
  };
};

const formatHookReport = (report: AgenticHookReport, compact: boolean): string => {
  const header = `HOOKS ${report.kind} ${report.ok ? 'PASS' : 'FAIL'} exit=${report.exitCode} dimensions=${report.dimensions.length} findings=${report.findings.length}`;
  if (compact || report.findings.length === 0) return header;

  const lines = report.findings.map((f) => `- [${f.dimension}] ${f.severity.toUpperCase()} ${f.code}: ${f.message}`);
  return [header, ...lines].join('\n');
};

const usageErr = (message: string): AgenticCliResponse => {
  return { statusCode: HTTP_STATUS.BAD_REQUEST, ok: false, exitCode: 2, body: { code: HTTP_STATUS.BAD_REQUEST, type: 'USAGE_ERROR', message } };
};

/** Handles `build-once-agentic hooks <run|check> [--kind <pre-commit|pre-push|pre-tool|pr-check>] [flags]`. */
export const handleAgenticHooks = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return usageErr(`Usage: build-once-agentic hooks <${SUBCOMMANDS.join('|')}> --kind <${AGENTIC_HOOK_KINDS.join('|')}> [flags]`);
  }

  const kindRaw = getFlag(event.flags, 'kind') ?? (sub === 'check' ? 'pre-commit' : undefined);
  if (!kindRaw || !isAgenticHookKind(kindRaw)) {
    return usageErr(`Missing or invalid --kind "${kindRaw ?? ''}". Expected one of: ${AGENTIC_HOOK_KINDS.join(', ')}.`);
  }

  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);
  const rootArg = getFlag(event.flags, AGENTIC_CLI_FLAGS.ROOT);
  const rootDir = rootArg ? path.resolve(event.cwd, rootArg) : event.cwd;

  const toolName = getFlag(event.flags, 'tool');
  const statePath = getFlag(event.flags, 'state');
  const stagedRaw = getFlag(event.flags, 'staged-files');
  const commitMessage = getFlag(event.flags, 'commit-msg');

  const handoffPath = getFlag(event.flags, 'handoff') ?? getFlag(event.flags, 'file');
  const maxLagMinutes = parseNonNegFlag(event.flags, 'max-lag-minutes');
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
      const blocked = report.circuitBreaker?.decision === 'block';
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
        body: { code: statusCode, type, message, data: report },
      };
    }

    return {
      statusCode: HTTP_STATUS.OK,
      ok: true,
      exitCode: 0,
      ...(rawText === undefined ? {} : { rawText }),
      body: { code: HTTP_STATUS.OK, type: 'OK', message: `Agentic hook "${kindRaw}" passed.`, data: report },
    };
  } catch (err: unknown) {
    return usageErr(err instanceof Error ? err.message : String(err));
  }
};
