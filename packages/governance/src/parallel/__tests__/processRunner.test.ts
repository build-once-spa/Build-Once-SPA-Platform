import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runOneTask, terminateChild } from '../processRunner.ts';

describe('processRunner', () => {
  it('runs a child process, streams output lines, and reports non-zero exit', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-proc-'));
    try {
      const okScript = path.join(dir, 'hello.mjs');
      fs.writeFileSync(okScript, 'console.log("line1"); console.error("err1");\n');

      const streamed: string[] = [];
      const active = new Set<ChildProcess>();
      const okRes = await runOneTask(
        {
          id: 0,
          label: 'hello',
          rawTarget: 'hello.mjs',
          kind: 'node-script',
          command: process.execPath,
          args: [okScript],
          cwd: dir,
        },
        active,
        {
          cwd: dir,
          stream: true,
          onStreamLine: (lbl, st, line) => streamed.push(`${lbl}:${st}:${line}`),
        },
      );

      assert.equal(okRes.status, 'pass');
      assert.equal(active.size, 0);
      assert.ok(streamed.includes('hello:stdout:line1'));
      assert.ok(streamed.includes('hello:stderr:err1'));

      const failRes = await runOneTask(
        {
          id: 1,
          label: 'bad',
          rawTarget: 'bad',
          kind: 'executable',
          command: path.join(dir, 'nope-bin'),
          args: [],
          cwd: dir,
        },
        active,
        { cwd: dir },
      );
      assert.equal(failRes.status, 'fail');
      assert.ok(failRes.stderr.length > 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('sends SIGTERM via terminateChild to an active child and no-ops after exit', async () => {
    const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 5000);'], { stdio: 'ignore' });
    await new Promise<void>((resolve) => {
      child.once('spawn', () => resolve());
    });

    const closed = new Promise<NodeJS.Signals | null>((resolve) => {
      child.once('close', (_code, sig) => resolve(sig));
    });
    terminateChild(child);
    const sig = await closed;
    assert.equal(sig, 'SIGTERM');

    // Calling again on an already-exited child should be a safe no-op.
    terminateChild(child);
    assert.equal(child.killed, true);
  });
});
