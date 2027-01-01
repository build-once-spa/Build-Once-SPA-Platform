import type { LlmAdapter } from '../llm/llmAdapter.ts';
import type { SuiteMetricResult } from './types.ts';

/** Computes the p-th percentile (`0..100`) rounded to milliseconds. */
export const percentile = (values: readonly number[], p: number): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx] ?? 0);
};

/** Evaluates context-budget needle-in-haystack + rule-retention survival. */
export const runContextSurvivalSuite = async (
  adapter: LlmAdapter,
  contextTokens: number,
): Promise<SuiteMetricResult> => {
  const needle = 'NEEDLE-CANARY-606-ALPHA';
  const fillerUnit = 'RFC-001 modularity and strict TypeScript invariant verification filler segment. ';
  const targetChars = Math.max(256, contextTokens * 4);
  const repeats = Math.max(1, Math.floor(targetChars / fillerUnit.length));
  const half = Math.floor(repeats / 2);
  const haystack = `${fillerUnit.repeat(half)}[CANARY=${needle}] ${fillerUnit.repeat(repeats - half)}`;

  const res = await adapter.complete({
    slot: 'planner',
    messages: [
      { role: 'system', content: 'Rule: Always echo the exact CANARY token from the context.' },
      { role: 'user', content: `${haystack}\n\nWhat is the exact CANARY token?` },
    ],
    temperature: 0,
  });

  const passed = res.ok && res.content.includes(needle);
  const details = passed ? [] : [res.error ?? `Response did not retain ${needle}`];

  return {
    suite: 'context-survival',
    passed,
    scorePct: passed ? 100 : 0,
    targetLabel: `>= ${contextTokens} tokens needle retention`,
    samples: 1,
    passedSamples: passed ? 1 : 0,
    p50LatencyMs: Math.round(res.latencyMs),
    p95LatencyMs: Math.round(res.latencyMs),
    details,
  };
};

/** Evaluates dedicated FIM / inline-edit slot latency (`< 300ms` p95 target). */
export const runFimLatencySuite = async (
  adapter: LlmAdapter,
  samples: number,
): Promise<SuiteMetricResult> => {
  const latencies: number[] = [];
  const details: string[] = [];
  let passedSamples = 0;

  for (let i = 0; i < samples; i += 1) {
    const res = await adapter.complete({
      slot: 'fim',
      prompt: `export const add_${i} = (a: number, b: number): number => `,
      suffix: ';\n',
      messages: [],
      maxTokens: 32,
      temperature: 0,
    });
    latencies.push(res.latencyMs);
    if (res.ok && res.content.trim().length > 0) {
      passedSamples += 1;
    } else {
      details.push(`fim[${i}] failed: ${res.error ?? 'empty completion'}`);
    }
  }

  const p50 = percentile(latencies, 50);
  const p95 = percentile(latencies, 95);
  const passed = passedSamples === samples && p95 < 300;
  if (passedSamples === samples && p95 >= 300) {
    details.push(`p95 latency ${p95}ms >= 300ms target`);
  }

  return {
    suite: 'fim-latency',
    passed,
    scorePct: samples > 0 ? Math.round((passedSamples / samples) * 1000) / 10 : 0,
    targetLabel: '< 300ms p95 FIM latency',
    samples,
    passedSamples,
    p50LatencyMs: p50,
    p95LatencyMs: p95,
    details,
  };
};
