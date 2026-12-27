import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleRunParallel } from '../runParallelController.ts';

describe('runParallelController', () => {
  it('validates flags and executes injected runParallelTasks service cleanly', async () => {
    const badConc = await handleRunParallel({
      command: 'run-parallel',
      rawArgs: ['--concurrency', '0', 'lint'],
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(badConc.exitCode, 2);

    const okRes = await handleRunParallel({
      command: 'run-parallel',
      rawArgs: ['--tasks', 'lint,test', '--compact'],
      flags: {},
      cwd: '.',
      services: createGovernanceServices({
        runParallelTasks: async (targets) => ({
          report: {
            ok: true, cwd: '.', concurrency: targets.length, failFast: false, totalDurationMs: 5,
            passed: targets.length, failed: 0, cancelled: 0, results: [],
          },
        }),
      }),
    });
    assert.equal(okRes.ok, true);
    assert.match(okRes.rawText ?? '', /^PASS run-parallel:/);
  });
});
