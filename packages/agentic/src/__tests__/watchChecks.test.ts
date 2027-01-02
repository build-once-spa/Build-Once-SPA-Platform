import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  compactFailedLog,
  computeAdaptivePollDelayMs,
  dispatchAgenticCli,
  type GhCommandResult,
  type GhCommandRunner,
} from '../index.ts';

type Scripted = (args: readonly string[]) => GhCommandResult;

function scriptedRunner(script: Scripted): { runner: GhCommandRunner; calls: string[][] } {
  const calls: string[][] = [];
  const runner: GhCommandRunner = async (args) => {
    calls.push([...args]);
    return script(args);
  };
  return { runner, calls };
}

describe('build-once-agentic watch-checks', () => {
  it('returns exit 0 when all checks pass and snapshots check counts', async () => {
    const { runner, calls } = scriptedRunner((args) => {
      if (args.includes('--watch')) return { exitCode: 0, stdout: 'all checks passed', stderr: '' };
      return {
        exitCode: 0,
        stdout: JSON.stringify([
          { name: 'typecheck-and-lint', bucket: 'pass', workflow: 'Merge Gate' },
          { name: 'rfc-compliance', bucket: 'pass', workflow: 'RFC' },
        ]),
        stderr: '',
      };
    });

    const res = await dispatchAgenticCli(
      [
        'watch-checks',
        '--repo',
        'org/repo',
        '--pr',
        '42',
        '--fail-fast',
        '--json',
      ],
      { serviceOverrides: { ghRunner: runner } },
    );

    assert.equal(res.ok, true);
    assert.equal(res.exitCode, 0);
    assert.equal(calls[0]?.includes('--fail-fast'), true);
    const data = res.body.data as { classification: string; checks: unknown[] };
    assert.equal(data.classification, 'pass');
    assert.equal(data.checks.length, 2);
  });

  it('short-circuits code failures and prints a compact failed-step digest', async () => {
    const noisyLog = Array.from({ length: 50 }, (_, i) => `step line ${i} ${'x'.repeat(260)}`).join('\n');
    const { runner, calls } = scriptedRunner((args) => {
      if (args.includes('--watch')) return { exitCode: 1, stdout: 'check failed', stderr: '' };
      if (args[0] === 'pr') {
        return {
          exitCode: 0,
          stdout: JSON.stringify([
            {
              name: 'CI / Build, Typecheck, Unit, Integration & CDK Synth',
              bucket: 'fail',
              workflow: 'CI',
              link: 'https://github.com/org/repo/actions/runs/555/job/9',
            },
          ]),
          stderr: '',
        };
      }
      if (args[0] === 'run' && args[1] === 'view' && args[2] === '555') {
        return { exitCode: 0, stdout: noisyLog, stderr: '' };
      }
      return { exitCode: 1, stdout: '', stderr: 'unexpected command' };
    });

    const res = await dispatchAgenticCli(
      [
        'watch-checks',
        '--repo',
        'org/repo',
        '--pr',
        '42',
        '--fail-fast',
        '--compact',
      ],
      { serviceOverrides: { ghRunner: runner } },
    );

    assert.equal(res.ok, false);
    assert.equal(res.exitCode, 1);
    assert.equal(calls.some((c) => c.join(' ') === 'run view 555 --log-failed'), true);
    assert.match(res.rawText ?? '', /^CHECKS FAIL org\/repo#42 classification=code-failure/);
    const data = res.body.data as { metadataOnly?: boolean; classification: string; diagnostics: string };
    assert.equal(data.classification, 'code-failure');
    const lines = data.diagnostics.split('\n');
    assert.ok(lines.length <= 30);
    assert.ok(lines.every((line) => line.length <= 200));
    assert.match(res.body.message, /Code\/check failure/);
  });

  it('classifies check-changeset failures as metadata-only with exact missing item hints', async () => {
    const { runner } = scriptedRunner((args) => {
      if (args.includes('--watch')) return { exitCode: 1, stdout: 'check failed', stderr: '' };
      if (args[0] === 'pr') {
        return {
          exitCode: 0,
          stdout: JSON.stringify([
            {
              name: 'check-changeset',
              bucket: 'fail',
              workflow: 'PR & Main Merge Gate',
              link: 'https://github.com/org/repo/actions/runs/777/job/3',
            },
          ]),
          stderr: '',
        };
      }
      if (args[0] === 'run') {
        return {
          exitCode: 0,
          stdout: 'checking PR body\nMissing required section: Linked Issue / Ticket\nAdd Closes #123 to the PR body',
          stderr: '',
        };
      }
      return { exitCode: 1, stdout: '', stderr: 'unexpected command' };
    });

    const res = await dispatchAgenticCli(
      [
        'watch-checks',
        '--repo',
        'org/repo',
        '--pr',
        '42',
        '--fail-fast',
      ],
      { serviceOverrides: { ghRunner: runner } },
    );

    assert.equal(res.ok, false);
    assert.equal(res.exitCode, 1);
    const data = res.body.data as { classification: string; diagnostics: string };
    assert.equal(data.classification, 'metadata-only');
    assert.match(data.diagnostics, /Missing required section: Linked Issue \/ Ticket/);
    assert.match(res.body.message, /gh pr edit/);
    assert.match(res.body.message, /re-run watch-checks/);
  });

  it('truncates oversized logs and enforces usage errors with exit code 2', async () => {
    const raw = Array.from({ length: 80 }, (_, i) => `line-${i} ${'y'.repeat(300)}`).join('\n');
    const digest = compactFailedLog(raw, 30, 200);
    const lines = digest.split('\n');
    assert.equal(lines.length, 30);
    assert.match(lines[0] ?? '', /^line-50 /);
    assert.ok(lines.every((line) => line.length <= 200));
    assert.match(lines[29] ?? '', /…$/);

    const missing = await dispatchAgenticCli(['watch-checks', '--repo', 'org/repo']);
    assert.equal(missing.ok, false);
    assert.equal(missing.exitCode, 2);
    const badRepo = await dispatchAgenticCli(['watch-checks', '--repo', 'not-a-slug', '--pr', '1']);
    assert.equal(badRepo.exitCode, 2);
  });

  it('computes adaptive poll delays (8s -> 2s) and enforces maxPolls cap cleanly', async () => {
    assert.equal(computeAdaptivePollDelayMs(5_000, 4), 8_000);
    assert.equal(computeAdaptivePollDelayMs(30_000, 4), 2_000);
    assert.equal(computeAdaptivePollDelayMs(5_000, 2), 2_000);

    let tick = 0;
    const sleeps: number[] = [];
    const { runner } = scriptedRunner(() => {
      tick += 1;
      if (tick === 1) {
        return {
          exitCode: 0,
          stdout: JSON.stringify([
            { name: 'build', bucket: 'pending', workflow: 'CI' },
            { name: 'lint', bucket: 'pending', workflow: 'CI' },
            { name: 'test', bucket: 'pending', workflow: 'CI' },
          ]),
          stderr: '',
        };
      }
      if (tick === 2) {
        return {
          exitCode: 0,
          stdout: JSON.stringify([
            { name: 'build', bucket: 'pass', workflow: 'CI' },
            { name: 'lint', bucket: 'pending', workflow: 'CI' },
          ]),
          stderr: '',
        };
      }
      return {
        exitCode: 0,
        stdout: JSON.stringify([
          { name: 'build', bucket: 'pass', workflow: 'CI' },
          { name: 'lint', bucket: 'pass', workflow: 'CI' },
        ]),
        stderr: '',
      };
    });

    const res = await dispatchAgenticCli(
      [
        'watch-checks',
        '--repo',
        'org/repo',
        '--pr',
        '99',
        '--adaptive',
        '--json',
      ],
      {
        serviceOverrides: {
          ghRunner: async () => ({
            exitCode: 0,
            stdout: JSON.stringify([
              { name: 'build', bucket: 'pass', workflow: 'CI' },
              { name: 'lint', bucket: 'pass', workflow: 'CI' },
            ]),
            stderr: '',
          }),
        },
      },
    );
    assert.equal(res.exitCode, 0);
    assert.equal((res.body.data as { pollCount?: number }).pollCount, 1);

    const { watchPullRequestChecks } = await import('../watch/watchChecks.ts');
    tick = 0;
    let fakeTime = 0;
    const direct = await watchPullRequestChecks({
      repo: 'org/repo',
      pr: 99,
      failFast: true,
      adaptive: true,
      runner,
      now: () => fakeTime,
      sleep: async (ms) => {
        sleeps.push(ms);
        fakeTime += ms;
      },
    });
    assert.equal(direct.ok, true);
    assert.equal(direct.pollCount, 3);
    assert.deepEqual(sleeps, [8_000, 2_000]);

    const capped = await watchPullRequestChecks({
      repo: 'org/repo',
      pr: 99,
      failFast: false,
      adaptive: true,
      pollConfig: { maxPolls: 2 },
      runner: async () => ({
        exitCode: 0,
        stdout: JSON.stringify([{ name: 'build', bucket: 'pending' }]),
        stderr: '',
      }),
      now: () => 0,
      sleep: async () => { },
    });
    assert.equal(capped.ok, false);
    assert.equal(capped.classification, 'runner-error');
    assert.equal(capped.pollCount, 2);
  });
});
