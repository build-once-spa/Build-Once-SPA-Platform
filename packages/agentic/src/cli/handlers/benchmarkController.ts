import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CLI_OUTPUT_FORMAT } from '@build-once-spa/contracts/cli';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { isBenchmarkSuiteId } from '#agentic/benchmark/constants';
import { runParityBenchmark } from '#agentic/benchmark/parityRunner';
import { formatParityScorecardMarkdown } from '#agentic/benchmark/scorecardFormatter';
import type { BenchmarkSuiteId } from '#agentic/benchmark/types';
import { isLlmApiStyle, isLlmAuthMode } from '#agentic/llm/constants';
import { LLM_DEFAULTS } from '#agentic/llm/llmDefaults';
import { isLlmEgressPolicy } from '#agentic/llm/policyConstants';
import type { LlmEndpointConfig, LlmRoleModelAliases } from '#agentic/llm/types';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import { CLI_RESPONSE_TYPES } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const strFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const val = flags[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : undefined;
};

const numFlag = (flags: AgenticCliFlags, key: string): number | undefined => {
  const raw = strFlag(flags, key);
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
};

const usageError = (message: string): AgenticCliResponse => ({
  statusCode: HTTP_STATUS.BAD_REQUEST,
  ok: false,
  exitCode: 2,
  body: { code: HTTP_STATUS.BAD_REQUEST, type: CLI_RESPONSE_TYPES.USAGE_ERROR, message },
});

/** Handles `build-once-agentic benchmark parity --base-url <url> [flags]`. */
export const handleAgenticBenchmark = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const subcommand = event.args?.[0] ?? 'parity';
  if (subcommand !== 'parity') {
    return usageError(`Unknown benchmark subcommand "${subcommand}" (expected: parity).`);
  }

  const baseUrl = strFlag(event.flags, 'base-url');
  if (!baseUrl) {
    return usageError('Missing required --base-url <url> for benchmark parity.');
  }

  const rawApiStyle = strFlag(event.flags, 'api-style') ?? LLM_DEFAULTS.apiStyle;
  if (!isLlmApiStyle(rawApiStyle)) {
    return usageError(`Invalid --api-style "${rawApiStyle}".`);
  }

  const rawAuthMode = strFlag(event.flags, 'auth-mode') ?? LLM_DEFAULTS.authMode;
  if (!isLlmAuthMode(rawAuthMode)) {
    return usageError(`Invalid --auth-mode "${rawAuthMode}".`);
  }

  const rawEgress = strFlag(event.flags, 'egress-policy') ?? LLM_DEFAULTS.egressPolicy;
  if (!isLlmEgressPolicy(rawEgress)) {
    return usageError(`Invalid --egress-policy "${rawEgress}".`);
  }

  const rawSuites = strFlag(event.flags, 'suites');
  let suites: BenchmarkSuiteId[] | undefined;
  if (rawSuites) {
    suites = [];
    for (const item of rawSuites.split(',').map((s) => s.trim()).filter(Boolean)) {
      if (!isBenchmarkSuiteId(item)) {
        return usageError(`Invalid suite "${item}" in --suites.`);
      }
      suites.push(item);
    }
  }

  const apiKey = strFlag(event.flags, 'api-key');
  const defaultModel = strFlag(event.flags, 'model');
  const plannerModel = strFlag(event.flags, 'planner-model');
  const fimModel = strFlag(event.flags, 'fim-model');
  const timeoutMs = numFlag(event.flags, 'timeout-ms');

  const roleAliases: LlmRoleModelAliases = {
    ...(plannerModel ? { planner: plannerModel } : {}),
    ...(fimModel ? { fim: fimModel } : {}),
  };

  const endpoint: LlmEndpointConfig = {
    baseUrl,
    apiStyle: rawApiStyle,
    authMode: rawAuthMode,
    egressPolicy: rawEgress,
    ...(apiKey ? { apiKey } : {}),
    ...(defaultModel ? { defaultModel } : {}),
    ...(Object.keys(roleAliases).length > 0 ? { roleAliases } : {}),
    ...(timeoutMs !== undefined ? { timeoutMs } : {}),
  };

  const contextTokens = numFlag(event.flags, 'context-tokens');
  const fimSamples = numFlag(event.flags, 'fim-samples');
  const toolCallSamples = numFlag(event.flags, 'tool-samples');

  try {
    const scorecard = await runParityBenchmark({
      endpoint,
      ...(suites ? { suites } : {}),
      ...(contextTokens !== undefined ? { contextTokens } : {}),
      ...(fimSamples !== undefined ? { fimSamples } : {}),
      ...(toolCallSamples !== undefined ? { toolCallSamples } : {}),
    });

    const format = event.flags[AGENTIC_CLI_FLAGS.JSON]
      ? CLI_OUTPUT_FORMAT.JSON
      : (strFlag(event.flags, 'format') ?? CLI_OUTPUT_FORMAT.MARKDOWN);
    const markdown = formatParityScorecardMarkdown(scorecard);
    const outPath = strFlag(event.flags, 'out');
    if (outPath) {
      const content = format === CLI_OUTPUT_FORMAT.JSON ? `${JSON.stringify(scorecard, null, 2)}\n` : `${markdown}\n`;
      writeFileSync(resolve(event.cwd, outPath), content, 'utf8');
    }

    const statusCode = scorecard.overallPassed ? HTTP_STATUS.OK : HTTP_STATUS.UNPROCESSABLE_ENTITY;
    return {
      statusCode,
      ok: scorecard.overallPassed,
      exitCode: scorecard.overallPassed ? 0 : 1,
      ...(format === CLI_OUTPUT_FORMAT.JSON ? {} : { rawText: markdown }),
      body: {
        code: statusCode,
        type: scorecard.overallPassed ? CLI_RESPONSE_TYPES.OK : 'BENCHMARK_FAILED',
        message: scorecard.overallPassed ? 'All parity benchmark suites passed.' : 'One or more parity suites failed.',
        data: scorecard,
      },
    };
  } catch (err: unknown) {
    return {
      statusCode: HTTP_STATUS.BAD_REQUEST,
      ok: false,
      exitCode: 2,
      body: {
        code: HTTP_STATUS.BAD_REQUEST,
        type: 'BENCHMARK_ERROR',
        message: err instanceof Error ? err.message : String(err),
      },
    };
  }
};
