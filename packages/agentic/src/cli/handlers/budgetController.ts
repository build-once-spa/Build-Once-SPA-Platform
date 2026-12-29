import { loadBudgetState, raiseBudgetWindow, resetBudgetState, resolveBudgetStatePath } from '#agentic/budget/budgetState';
import { DEFAULT_EFFICIENCY_BUDGET, evaluateCircuitBreaker } from '#agentic/budget/circuitBreaker';
import type { BudgetState, CircuitBreakerResult, EfficiencyCounters } from '#agentic/budget/types';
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
  const usd = parseNonNegFlag(flags, 'usd');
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

const usageErr = (message: string): AgenticCliResponse => {
  return { statusCode: 400, ok: false, exitCode: 2, body: { code: 400, type: 'USAGE_ERROR', message } };
};

/** Handles `build-once-agentic budget <status|check|raise|reset|hook> [flags]`. */
export const handleAgenticBudget = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return usageErr(`Usage: build-once-agentic budget <${SUBCOMMANDS.join('|')}> [flags]`);
  }

  const json = Boolean(event.flags['json']);
  const compact = Boolean(event.flags['compact']);
  const statePath = resolveBudgetStatePath(event.cwd, getFlag(event.flags, 'state'));
  const nowOpt = event.services.now ? { now: event.services.now } : {};

  try {
    if (sub === 'reset') {
      const state = resetBudgetState(statePath, nowOpt);
      const rawText = json ? undefined : `Budget state reset -> ${statePath}`;
      return { statusCode: 200, ok: true, exitCode: 0, ...(rawText === undefined ? {} : { rawText }), body: { code: 200, type: 'OK', message: 'Budget state reset', data: { statePath, state } } };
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
      return { statusCode: 200, ok: true, exitCode: 0, ...(rawText === undefined ? {} : { rawText }), body: { code: 200, type: 'OK', message: 'Budget window raised', data: { statePath, state } } };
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
      return { statusCode: 200, ok: true, exitCode: 0, ...(rawText === undefined ? {} : { rawText }), body: { code: 200, type: 'OK', message: 'Budget status', data: { statePath, state, evaluation } } };
    }

    const rawText = json ? undefined : formatEvaluationText(evaluation, compact);
    if (evaluation.decision === 'block') {
      return {
        statusCode: 429,
        ok: false,
        exitCode: 2,
        ...(rawText === undefined ? {} : { rawText }),
        body: { code: 429, type: 'EFFICIENCY_THRESHOLD_EXCEEDED', message: evaluation.stopAndAskPrompt ?? 'Efficiency threshold exceeded.', data: evaluation },
      };
    }

    return {
      statusCode: 200,
      ok: true,
      exitCode: 0,
      ...(rawText === undefined ? {} : { rawText }),
      body: { code: 200, type: evaluation.code, message: evaluation.stopAndAskPrompt ?? 'Efficiency budget check passed.', data: evaluation },
    };
  } catch (err: unknown) {
    return usageErr(err instanceof Error ? err.message : String(err));
  }
};
