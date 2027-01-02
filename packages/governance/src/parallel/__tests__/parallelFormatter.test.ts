import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatParallelReport } from '../parallelFormatter.ts';
import type { ParallelRunReport } from '../types.ts';

function sampleReport(ok: boolean): ParallelRunReport {
  return {
    ok,
    cwd: '/repo',
    concurrency: 2,
    failFast: false,
    totalDurationMs: 42,
    passed: 1,
    failed: ok ? 0 : 1,
    cancelled: ok ? 0 : 1,
    results: [
      {
        id: 0,
        label: 'lint',
        rawTarget: 'lint',
        kind: 'npm-script',
        status: 'pass',
        exitCode: 0,
        signal: null,
        durationMs: 12,
        stdout: 'ok',
        stderr: '',
      },
      ...(ok ? [] : [
        {
          id: 1,
          label: 'test',
          rawTarget: 'test',
          kind: 'npm-script' as const,
          status: 'fail' as const,
          exitCode: 1,
          signal: null,
          durationMs: 20,
          stdout: 'fail out',
          stderr: 'err line',
        },
        {
          id: 2,
          label: 'build',
          rawTarget: 'build',
          kind: 'npm-script' as const,
          status: 'cancelled' as const,
          exitCode: null,
          signal: 'SIGTERM' as const,
          durationMs: 10,
          stdout: '',
          stderr: '',
        },
      ]),
    ],
  };
}

describe('formatParallelReport', () => {
  it('formats compact passing and failing parallel reports', () => {
    const passCompact = formatParallelReport(sampleReport(true), { compact: true });
    assert.match(passCompact, /^PASS run-parallel: 1\/1 tasks/);

    const failCompact = formatParallelReport(sampleReport(false), { compact: true });
    assert.match(failCompact, /FAIL run-parallel: 1 failed, 1 passed, 1 cancelled \(test\)/);
    assert.match(failCompact, /--- output \(test\) ---/);
  });

  it('formats verbose and non-verbose detailed reports', () => {
    const normal = formatParallelReport(sampleReport(false));
    assert.match(normal, /CANCELLED \[npm-script\] build \(10ms, signal=SIGTERM\)/);
    assert.equal(normal.includes('--- output (lint) ---'), false);

    const verbose = formatParallelReport(sampleReport(true), { verbose: true });
    assert.match(verbose, /--- output \(lint\) ---/);
  });
});
