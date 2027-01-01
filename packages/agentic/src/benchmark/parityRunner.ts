import { validateLlmEndpoint } from '../llm/endpointValidator.ts';
import { createLlmAdapter, type LlmAdapter } from '../llm/llmAdapter.ts';
import { BENCHMARK_SUITE_IDS } from './constants.ts';
import { runContextSurvivalSuite, runFimLatencySuite } from './contextAndFimSuites.ts';
import { runRfcAdvisoryJsonSuite } from './rfcAdvisorySuite.ts';
import { runParallelToolCallSuite, runToolCallingSuite } from './suites.ts';
import type {
  BenchmarkSuiteId,
  ParityBenchmarkOptions,
  ParityScorecard,
  SuiteMetricResult,
} from './types.ts';

const DEFAULT_CONTEXT_TOKENS = 65_536;
const DEFAULT_FIM_SAMPLES = 5;
const DEFAULT_TOOL_CALL_SAMPLES = 10;

type SuiteRunner = (
  adapter: LlmAdapter,
  opts: { contextTokens: number; fimSamples: number; toolCallSamples: number },
) => Promise<SuiteMetricResult>;

const SUITE_RUNNERS: Readonly<Record<BenchmarkSuiteId, SuiteRunner>> = Object.freeze({
  'tool-calling': (adapter, opts) => runToolCallingSuite(adapter, opts.toolCallSamples),
  'parallel-tool-calls': (adapter) => runParallelToolCallSuite(adapter),
  'context-survival': (adapter, opts) => runContextSurvivalSuite(adapter, opts.contextTokens),
  'fim-latency': (adapter, opts) => runFimLatencySuite(adapter, opts.fimSamples),
  'rfc-advisory-json': (adapter) => runRfcAdvisoryJsonSuite(adapter),
});

/** Runs the deterministic tool-calling & context-budget parity benchmark suite. */
export const runParityBenchmark = async (options: ParityBenchmarkOptions): Promise<ParityScorecard> => {
  const validation = validateLlmEndpoint(options.endpoint);
  if (!validation.ok) {
    throw new Error(`${validation.code}: ${validation.message}`);
  }

  const adapter = createLlmAdapter(options.endpoint, {
    ...(options.fetch ? { fetch: options.fetch } : {}),
    ...(options.now ? { now: options.now } : {}),
  });

  const selectedSuites: readonly BenchmarkSuiteId[] = options.suites && options.suites.length > 0
    ? options.suites
    : BENCHMARK_SUITE_IDS;

  const runnerOpts = {
    contextTokens: options.contextTokens ?? DEFAULT_CONTEXT_TOKENS,
    fimSamples: options.fimSamples ?? DEFAULT_FIM_SAMPLES,
    toolCallSamples: options.toolCallSamples ?? DEFAULT_TOOL_CALL_SAMPLES,
  };

  const results: SuiteMetricResult[] = [];
  for (const suite of selectedSuites) {
    results.push(await SUITE_RUNNERS[suite](adapter, runnerOpts));
  }

  const nowMs = options.now ? options.now() : Date.now();
  return {
    schemaVersion: '1.0.0',
    timestamp: new Date(nowMs).toISOString(),
    baseUrl: options.endpoint.baseUrl,
    apiStyle: options.endpoint.apiStyle,
    egressPolicy: options.endpoint.egressPolicy ?? 'local-only',
    overallPassed: results.every((r) => r.passed),
    suites: results,
  };
};
