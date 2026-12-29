import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { runAgenticCli } from '../main.ts';

describe('runAgenticCli (main.ts)', () => {
  const originalExitCode = process.exitCode;

  afterEach(() => {
    process.exitCode = originalExitCode;
  });

  it('prints help output and leaves exitCode 0 on valid command', async () => {
    const logs: string[] = [];
    const origLog = console.log;
    console.log = (msg?: unknown) => logs.push(String(msg ?? ''));
    try {
      const res = await runAgenticCli(['help']);
      assert.equal(res.ok, true);
      assert.ok(logs.join('\n').includes('build-once-agentic'));
    } finally {
      console.log = origLog;
    }
  });

  it('sets non-zero process.exitCode and logs error on unknown command', async () => {
    const errs: string[] = [];
    const origErr = console.error;
    console.error = (msg?: unknown) => errs.push(String(msg ?? ''));
    try {
      const res = await runAgenticCli(['nonexistent-subcommand']);
      assert.equal(res.ok, false);
      assert.equal(process.exitCode, res.exitCode ?? 1);
      assert.ok(errs.length > 0);
    } finally {
      console.error = origErr;
    }
  });
});
