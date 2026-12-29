import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runCoverageGate } from '../coverageGate.ts';

function withTempDir(run: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cov-gate-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('runCoverageGate', () => {
  it('fails closed when zero test files match or runner exits non-zero', () => {
    withTempDir((dir) => {
      const empty = runCoverageGate({ cwd: dir, testFiles: ['missing/*.test.ts'] });
      assert.equal(empty.ok, false);
      assert.equal(empty.testFiles, 0);
      assert.match(empty.failures[0] ?? '', /zero test files matched/);

      fs.mkdirSync(path.join(dir, 'src/__tests__'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/__tests__/a.test.ts'), '');
      const failedProc = runCoverageGate({
        cwd: dir,
        testFiles: ['src/__tests__/*.test.ts'],
        runner: () => ({ status: 1, stdout: '✖ boom\n', stderr: '' }),
      });
      assert.equal(failedProc.ok, false);
      assert.match(failedProc.failures[0] ?? '', /test exit=1/);
    });
  });

  it('enforces line, branch, and function thresholds from runner totals', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'src/__tests__'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/__tests__/a.test.ts'), '');

      const pass = runCoverageGate({
        cwd: dir,
        minLines: 80,
        minBranches: 75,
        minFuncs: 80,
        testFiles: ['src/__tests__/*.test.ts'],
        runner: () => ({ status: 0, stdout: 'all files | 91.00 | 82.00 | 88.00 |', stderr: '' }),
      });
      assert.deepEqual(pass.failures, []);
      assert.equal(pass.ok, true);
      assert.deepEqual(pass.failures, []);

      const below = runCoverageGate({
        cwd: dir,
        minLines: 90,
        minBranches: 85,
        minFuncs: 90,
        testFiles: ['src/__tests__/*.test.ts'],
        runner: () => ({ status: 0, stdout: 'all files | 70.00 | 60.00 | 50.00 |', stderr: '' }),
      });
      assert.equal(below.ok, false);
      assert.equal(below.failures.length, 3);
    });
  });
});
