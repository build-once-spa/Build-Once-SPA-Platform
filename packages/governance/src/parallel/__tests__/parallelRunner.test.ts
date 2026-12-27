import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runParallelTasks } from '../parallelRunner.ts';

function withTempDir(run: (dir: string) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-parallel-run-'));
  return run(dir).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
}

describe('runParallelTasks', () => {
  it('returns resolution errors without spawning when targets are invalid', async () => {
    await withTempDir(async (dir) => {
      const res = await runParallelTasks(['missing-script'], { cwd: dir });
      assert.equal(res.report, undefined);
      assert.ok((res.errors?.length ?? 0) > 0);
    });
  });

  it('executes valid node scripts and supports failFast cancellation', async () => {
    await withTempDir(async (dir) => {
      fs.writeFileSync(path.join(dir, 'ok.mjs'), 'console.log("ok");\n');
      fs.writeFileSync(path.join(dir, 'fail.mjs'), 'process.exit(2);\n');
      fs.writeFileSync(path.join(dir, 'slow.mjs'), 'setTimeout(() => {}, 5000);\n');

      const okRun = await runParallelTasks(['ok.mjs'], { cwd: dir, concurrency: 1 });
      assert.equal(okRun.report?.ok, true);
      assert.equal(okRun.report?.passed, 1);

      const ffRun = await runParallelTasks(['fail.mjs', 'slow.mjs'], {
        cwd: dir,
        concurrency: 1,
        failFast: true,
      });
      assert.equal(ffRun.report?.ok, false);
      assert.equal(ffRun.report?.failed, 1);
      assert.equal(ffRun.report?.cancelled, 1);
    });
  });
});
