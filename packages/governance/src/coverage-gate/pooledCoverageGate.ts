import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildWorkerEnv } from '../config/defaults/envDefaults.ts';
import {
  evaluateThresholds,
  extractDiagnosticLines,
  resolveGateSetup,
  runCoverageGate,
  type CoverageGateOptions,
  type CoverageGateReport,
} from './coverageGate.ts';
import { defaultAsyncCoverageRunner, partitionTestFiles, type CoverageCommandResult } from './coverageHelpers.ts';
import { aggregateV8Coverage } from './v8CoverageAggregator.ts';

const POOLED_WORKER_SCRIPT = [
  "const { run } = require('node:test');",
  "const s = run({ files: process.argv.slice(1), isolation: 'none' });",
  "s.on('test:fail', (d) => { console.error('✖', d.name, d.details?.error?.message ?? ''); process.exitCode = 1; });",
  's.resume();',
].join(' ');

const resolveIsolationFlag = (mode: 'none' | 'process'): string | null => {
  if (process.allowedNodeEnvironmentFlags.has('--test-isolation')) return `--test-isolation=${mode}`;
  if (process.allowedNodeEnvironmentFlags.has('--experimental-test-isolation')) return `--experimental-test-isolation=${mode}`;
  return null;
};

/**
 * Runs worker-pooled `--test-isolation=none` for stateless tests
 * plus `--test-isolation=process` for `isolatedTests`, aggregating V8 coverage via `NODE_V8_COVERAGE`.
 */
export const runCoverageGateAsync = async (options: CoverageGateOptions): Promise<CoverageGateReport> => {
  if (options.runner) return runCoverageGate(options);

  const { thresholds, expandedTests, includes, excludes, scopeFailures } = resolveGateSetup(options);
  if (expandedTests.length === 0) {
    return {
      ok: false,
      testFiles: 0,
      totals: null,
      thresholds,
      failures: ['zero test files matched'],
    };
  }

  const { stateless, isolated } = partitionTestFiles(expandedTests, options.isolatedTests ?? [], options.cwd);
  const asyncRunner = options.asyncRunner ?? defaultAsyncCoverageRunner;
  const v8CoverageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v8-cov-'));

  try {
    const workerEnv = buildWorkerEnv({ NODE_V8_COVERAGE: v8CoverageDir });
    const tasks: Array<Promise<CoverageCommandResult>> = [];

    if (stateless.length > 0) {
      const workerCount = Math.max(1, Math.min(stateless.length, options.workers ?? os.availableParallelism()));
      const isolationNone = resolveIsolationFlag('none');
      const buckets: string[][] = Array.from({ length: workerCount }, () => []);

      for (let i = 0; i < stateless.length; i += 1) {
        const file = stateless[i];
        if (file) buckets[i % workerCount]?.push(file);
      }

      for (const bucket of buckets) {
        if (bucket.length > 0) {
          const args = isolationNone
            ? ['--test', isolationNone, ...bucket]
            : ['-e', POOLED_WORKER_SCRIPT, ...bucket];
          tasks.push(asyncRunner(args, options.cwd, workerEnv));
        }
      }
    }

    if (isolated.length > 0) {
      const isolationProcess = resolveIsolationFlag('process');
      const args = ['--test', ...(isolationProcess ? [isolationProcess] : []), ...isolated];
      tasks.push(asyncRunner(args, options.cwd, workerEnv));
    }

    const results = await Promise.all(tasks);
    const failed = results.find((res) => res.status !== 0);
    if (failed) {
      return {
        ok: false,
        testFiles: expandedTests.length,
        totals: null,
        thresholds,
        failures: [`test exit=${failed.status ?? 1}, parsedTotals=false`, ...extractDiagnosticLines(`${failed.stdout}\n${failed.stderr}`)],
      };
    }

    const totals = aggregateV8Coverage({
      v8CoverageDir,
      cwd: options.cwd,
      includes,
      excludes,
    });
    if (!totals) {
      return {
        ok: false,
        testFiles: expandedTests.length,
        totals: null,
        thresholds,
        failures: ['test exit=0, parsedTotals=false'],
      };
    }

    return evaluateThresholds(expandedTests.length, totals, thresholds, scopeFailures);
  } finally {
    fs.rmSync(v8CoverageDir, { recursive: true, force: true });
  }
};
