import type { BenchmarkSuiteId } from './types.ts';

/** Supported parity benchmark suite identifiers. */
export const BENCHMARK_SUITE_IDS: readonly BenchmarkSuiteId[] = Object.freeze([
  'tool-calling',
  'parallel-tool-calls',
  'context-survival',
  'fim-latency',
  'rfc-advisory-json',
]);

/** Type guard for `BenchmarkSuiteId`. */
export const isBenchmarkSuiteId = (value: unknown): value is BenchmarkSuiteId =>
  typeof value === 'string' && BENCHMARK_SUITE_IDS.some((item) => item === value);
