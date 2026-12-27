import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runAdaptivePollLoop, runBlockingWatch } from '../watchPollRunner.ts';

describe('agentic watch watchPollRunner', () => {
  it('polls adaptively until pending checks settle and short-circuits on failFast', async () => {
    let calls = 0;
    const settled = await runAdaptivePollLoop({
      repo: 'org/repo',
      pr: 4,
      failFast: false,
      sleep: async () => undefined,
      now: () => calls * 1000,
      runner: async () => {
        calls += 1;
        return {
          exitCode: 0,
          stdout: JSON.stringify([{ name: 'ci', bucket: calls < 2 ? 'pending' : 'pass' }]),
          stderr: '',
        };
      },
    });
    assert.equal(settled.ok, true);
    assert.equal(settled.pollCount, 2);

    const blocked = await runBlockingWatch({
      repo: 'org/repo',
      pr: 4,
      failFast: true,
      runner: async (args) =>
        args.includes('--json')
          ? { exitCode: 0, stdout: JSON.stringify([{ name: 'ci', bucket: 'fail' }]), stderr: '' }
          : { exitCode: 1, stdout: '', stderr: 'failed' },
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.failedChecks.length, 1);
  });
});
