import type {
  LlmApiStyle,
  LlmEgressPolicy,
  LlmEndpointConfig,
  LlmFetchPort,
} from '../llm/types.ts';

/** Supported parity benchmark suite identifiers. */
export type BenchmarkSuiteId =
  | 'tool-calling'
  | 'parallel-tool-calls'
  | 'context-survival'
  | 'fim-latency'
  | 'rfc-advisory-json';

/** Configuration options for `runParityBenchmark`. */
export interface ParityBenchmarkOptions {
  readonly endpoint: LlmEndpointConfig;
  readonly suites?: readonly BenchmarkSuiteId[];
  readonly contextTokens?: number;
  readonly fimSamples?: number;
  readonly toolCallSamples?: number;
  readonly fetch?: LlmFetchPort;
  readonly now?: () => number;
}

/** Per-suite evaluation metrics emitted in a parity scorecard. */
export interface SuiteMetricResult {
  readonly suite: BenchmarkSuiteId;
  readonly passed: boolean;
  readonly scorePct: number;
  readonly targetLabel: string;
  readonly samples: number;
  readonly passedSamples: number;
  readonly p50LatencyMs: number;
  readonly p95LatencyMs: number;
  readonly details: readonly string[];
}

/** Machine-readable parity benchmark scorecard. */
export interface ParityScorecard {
  readonly schemaVersion: '1.0.0';
  readonly timestamp: string;
  readonly baseUrl: string;
  readonly apiStyle: LlmApiStyle;
  readonly egressPolicy: LlmEgressPolicy;
  readonly overallPassed: boolean;
  readonly suites: readonly SuiteMetricResult[];
}
