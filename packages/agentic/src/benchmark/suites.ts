import type { LlmAdapter } from '../llm/llmAdapter.ts';
import type { LlmToolDefinition } from '../llm/types.ts';
import { percentile } from './contextAndFimSuites.ts';
import type { SuiteMetricResult } from './types.ts';

const READ_FILE_TOOL: LlmToolDefinition = {
  name: 'read_file',
  description: 'Read a file slice by path and line range.',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string' },
      startLine: { type: 'integer' },
      endLine: { type: 'integer' },
    },
    required: ['path'],
  },
};

const SEARCH_CODE_TOOL: LlmToolDefinition = {
  name: 'search_code',
  description: 'Search workspace files for a symbol or pattern.',
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string' },
      glob: { type: 'string' },
    },
    required: ['query'],
  },
};

/** Evaluates structured single & multi-argument tool-calling JSON validity (`>= 98%` target). */
export const runToolCallingSuite = async (
  adapter: LlmAdapter,
  samples: number,
): Promise<SuiteMetricResult> => {
  const latencies: number[] = [];
  const details: string[] = [];
  let passedSamples = 0;

  for (let i = 0; i < samples; i += 1) {
    const isMultiArg = i % 2 === 1;
    const res = await adapter.complete({
      slot: 'executor',
      messages: [
        { role: 'system', content: 'Use the provided tool and return valid JSON arguments.' },
        {
          role: 'user',
          content: isMultiArg
            ? `Read src/index.ts lines 1 to ${10 + i}.`
            : 'Read package.json.',
        },
      ],
      tools: [READ_FILE_TOOL],
      temperature: 0,
    });
    latencies.push(res.latencyMs);

    const call = res.toolCalls.find((t) => t.name === 'read_file');
    const validPath = typeof call?.arguments?.['path'] === 'string' && call.arguments['path'].length > 0;
    const validMulti = !isMultiArg || typeof call?.arguments?.['startLine'] === 'number';

    if (res.ok && call && validPath && validMulti) {
      passedSamples += 1;
    } else {
      details.push(`sample[${i}] failed: ${res.error ?? 'missing or invalid read_file tool call'}`);
    }
  }

  const scorePct = samples > 0 ? Math.round((passedSamples / samples) * 1000) / 10 : 0;
  return {
    suite: 'tool-calling',
    passed: scorePct >= 98,
    scorePct,
    targetLabel: '>= 98% JSON validity',
    samples,
    passedSamples,
    p50LatencyMs: percentile(latencies, 50),
    p95LatencyMs: percentile(latencies, 95),
    details,
  };
};

/** Evaluates parallel multi-tool dispatch in a single assistant turn. */
export const runParallelToolCallSuite = async (adapter: LlmAdapter): Promise<SuiteMetricResult> => {
  const res = await adapter.complete({
    slot: 'executor',
    messages: [
      { role: 'system', content: 'Call both read_file and search_code in a single parallel turn.' },
      { role: 'user', content: 'Read src/index.ts and search for resolveAgentTarget.' },
    ],
    tools: [READ_FILE_TOOL, SEARCH_CODE_TOOL],
    parallelToolCalls: true,
    temperature: 0,
  });

  const hasRead = res.toolCalls.some((t) => t.name === 'read_file' && typeof t.arguments?.['path'] === 'string');
  const hasSearch = res.toolCalls.some((t) => t.name === 'search_code' && typeof t.arguments?.['query'] === 'string');
  const passed = res.ok && hasRead && hasSearch;
  const details = passed
    ? []
    : [res.error ?? `Expected read_file + search_code, got [${res.toolCalls.map((t) => t.name).join(', ')}]`];

  return {
    suite: 'parallel-tool-calls',
    passed,
    scorePct: passed ? 100 : 0,
    targetLabel: '100% multi-tool dispatch',
    samples: 1,
    passedSamples: passed ? 1 : 0,
    p50LatencyMs: Math.round(res.latencyMs),
    p95LatencyMs: Math.round(res.latencyMs),
    details,
  };
};
