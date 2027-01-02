import {
  loadBudgetState,
  raiseBudgetWindow,
  resetBudgetState,
  resolveBudgetStatePath,
} from '#agentic/budget/budgetState';
import { DEFAULT_EFFICIENCY_BUDGET, evaluateCircuitBreaker } from '#agentic/budget/circuitBreaker';
import type { BudgetState, CircuitBreakerResult, EfficiencyCounters } from '#agentic/budget/types';
import { CURRENCY_TOKEN } from '#agentic/constants/atomicTokens';
import { POLICY_VERDICT } from '#agentic/constants/policyVerdicts';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import {
  CLI_RESPONSE_TYPES,
  createCliError,
  createCliOk,
  createCliUsageError,
} from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const SUBCOMMANDS = ['status', 'check', 'raise', 'reset', 'hook'] as const;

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

const mergeCounters = (state: BudgetState, flags: AgenticCliFlags): EfficiencyCounters => {
  const tokens = parseNonNegFlag(flags, 'tokens');
  const usd = parseNonNegFlag(flags, CURRENCY_TOKEN.USD);
  const transcriptBytes = parseNonNegFlag(flags, 'transcript-bytes');
  const modelTier = getFlag(flags, 'model-tier');

  const perMillionTokens = parseNonNegFlag(flags, 'per-million-tokens');
  const toolCalls = parseNonNegFlag(flags, 'calls', 'tool-calls');
  const consecutiveRetries = parseNonNegFlag(flags, 'retries', 'consecutive-retries');
  const subagentSpawns = parseNonNegFlag(flags, 'spawns', 'subagent-spawns');

  const resolvedTokens = tokens ?? (state.counters.tokens > 0 ? state.counters.tokens : undefined);
  const resolvedBytes = transcriptBytes ?? (state.counters.transcriptBytes > 0 ? state.counters.transcriptBytes : undefined);
  const resolvedUsd = usd ?? (state.counters.usd > 0 ? state.counters.usd : undefined);

  return {
    ...(resolvedTokens === undefined ? {} : { tokens: resolvedTokens }),
    ...(resolvedUsd === undefined ? {} : { usd: resolvedUsd }),
    ...(resolvedBytes === undefined ? {} : { transcriptBytes: resolvedBytes }),
    ...(modelTier === undefined ? {} : { modelTier }),
    ...(perMillionTokens === undefined ? {} : { perMillionTokens }),
    toolCalls: toolCalls ?? state.counters.toolCalls,
    consecutiveRetries: consecutiveRetries ?? state.counters.consecutiveRetries,
    subagentSpawns: subagentSpawns ?? state.counters.subagentSpawns,
  };
};

const formatEvaluationText = (result: CircuitBreakerResult, compact: boolean): string => {
  const base = `BUDGET ${result.decision.toUpperCase()} code=${result.code} tokens=${result.usage.tokens} usd=$${result.usage.usd.toFixed(4)} breached=${result.breached.length}`;
  if (compact || !result.stopAndAskPrompt) return base;
  return `${base}\n${result.stopAndAskPrompt}`;
};

/** Handles `build-once-agentic budget <status|check|raise|reset|hook> [flags]`. */
export const handleAgenticBudget = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return createCliUsageError(`Usage: build-once-agentic budget <${SUBCOMMANDS.join('|')}> [flags]`);
  }

  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);
  const statePath = resolveBudgetStatePath(event.cwd, getFlag(event.flags, 'state'));
  const nowOpt = event.services.now ? { now: event.services.now } : {};

  try {
    if (sub === 'reset') {
      const state = resetBudgetState(statePath, nowOpt);
      const rawText = json ? undefined : `Budget state reset -> ${statePath}`;
      return createCliOk('Budget state reset', { statePath, state }, { exitCode: 0, ...(rawText === undefined ? {} : { rawText }) });
    }

    if (sub === 'raise') {
      const extraTokens = parseNonNegFlag(event.flags, 'add-tokens');
      const extraUsd = parseNonNegFlag(event.flags, 'add-usd');
      const extraCalls = parseNonNegFlag(event.flags, 'add-calls');
      const reason = getFlag(event.flags, 'reason');

      const state = raiseBudgetWindow(statePath, {
        ...(extraTokens === undefined ? {} : { extraTokens }),
        ...(extraUsd === undefined ? {} : { extraUsd }),
        ...(extraCalls === undefined ? {} : { extraCalls }),
        ...(reason === undefined ? {} : { reason }),
      }, nowOpt);

      const ext = state.windowExtension;
      const rawText = json ? undefined : `Budget raised: +tokens=${ext.extraTokens} +usd=$${ext.extraUsd} +calls=${ext.extraCalls}`;
      return createCliOk('Budget window raised', { statePath, state }, { exitCode: 0, ...(rawText === undefined ? {} : { rawText }) });
    }

    const state = loadBudgetState(statePath, nowOpt);
    const counters = mergeCounters(state, event.flags);
    const toolName = getFlag(event.flags, 'tool');
    const evaluation = evaluateCircuitBreaker(counters, DEFAULT_EFFICIENCY_BUDGET, {
      ...(toolName === undefined ? {} : { toolName }),
      windowExtension: state.windowExtension,
    });

    if (sub === 'status') {
      const rawText = json ? undefined : formatEvaluationText(evaluation, compact);
      return createCliOk('Budget status', {
        statePath,
        state,
        evaluation,
      }, { exitCode: 0, ...(rawText === undefined ? {} : { rawText }) });
    }

    const rawText = json ? undefined : formatEvaluationText(evaluation, compact);
    if (evaluation.decision === POLICY_VERDICT.BLOCK) {
      return createCliError(
        CLI_RESPONSE_TYPES.EFFICIENCY_THRESHOLD_EXCEEDED,
        evaluation.stopAndAskPrompt ?? 'Efficiency threshold exceeded.',
        {
          statusCode: 429,
          exitCode: 2,
          ...(rawText === undefined ? {} : { rawText }),
          data: evaluation,
        },
      );
    }

    return createCliOk(evaluation.stopAndAskPrompt ?? 'Efficiency budget check passed.', evaluation, {
      exitCode: 0,
      type: evaluation.code,
      ...(rawText === undefined ? {} : { rawText }),
    });
  } catch (err: unknown) {
    return createCliUsageError(err instanceof Error ? err.message : String(err));
  }
};
