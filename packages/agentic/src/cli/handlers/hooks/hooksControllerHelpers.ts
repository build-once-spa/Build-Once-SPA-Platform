import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import type { EfficiencyCounters } from '#agentic/budget/types';
import type { AgenticCliFlags } from '#agentic/cli/types';
import { CURRENCY_TOKEN } from '#agentic/constants/atomicTokens';
import type { AgenticHookReport } from '#agentic/hooks/types';

/** Reads a trimmed non-empty string flag if present. */
export const getHookFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

/** Parses the first present non-negative finite numeric flag among `keys`. */
export const parseNonNegHookFlag = (flags: AgenticCliFlags, ...keys: string[]): number | undefined => {
  for (const key of keys) {
    const raw = getHookFlag(flags, key);
    if (raw === undefined) continue;
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) {
      throw new Error(`Invalid --${key} "${raw}" (expected non-negative finite number).`);
    }
    return num;
  }
  return undefined;
};

/** Parses optional efficiency counter overrides from CLI flags. */
export const parseCountersOverride = (flags: AgenticCliFlags): EfficiencyCounters | undefined => {
  const tokens = parseNonNegHookFlag(flags, 'tokens');
  const usd = parseNonNegHookFlag(flags, CURRENCY_TOKEN.USD);
  const transcriptBytes = parseNonNegHookFlag(flags, 'transcript-bytes');
  const toolCalls = parseNonNegHookFlag(flags, 'calls', 'tool-calls');
  const consecutiveRetries = parseNonNegHookFlag(flags, 'retries', 'consecutive-retries');
  const subagentSpawns = parseNonNegHookFlag(flags, 'spawns', 'subagent-spawns');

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

/** Formats an `AgenticHookReport` for terminal output. */
export const formatHookReport = (report: AgenticHookReport, compact: boolean): string => {
  const header = `HOOKS ${report.kind} ${report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} exit=${report.exitCode} dimensions=${report.dimensions.length} findings=${report.findings.length}`;
  if (compact || report.findings.length === 0) return header;

  const lines = report.findings.map((f) => `- [${f.dimension}] ${f.severity.toUpperCase()} ${f.code}: ${f.message}`);
  return [header, ...lines].join('\n');
};
