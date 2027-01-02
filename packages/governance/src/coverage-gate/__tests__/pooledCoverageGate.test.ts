import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';
import { runCoverageGateAsync } from '../pooledCoverageGate.ts';

describe('runCoverageGateAsync', () => {
  it('pools stateless tests across shards and buckets isolatedTests via NODE_V8_COVERAGE', async () => {
    const calls: Array<{ args: readonly string[]; covDir: string | undefined }> = [];
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cov-gate-async-'));
    try {
      const srcDir = path.join(dir, 'src');
      const testDir = path.join(dir, 'src/__tests__');
      fs.mkdirSync(testDir, { recursive: true });
      const modPath = path.join(srcDir, 'math.ts');
      const source = 'export const add = (a: number, b: number): number => a + b;\n';
      fs.writeFileSync(modPath, source);
      fs.writeFileSync(path.join(testDir, 'a.test.ts'), '');
      fs.writeFileSync(path.join(testDir, 'b.test.ts'), '');
      fs.writeFileSync(path.join(testDir, 'iso.test.ts'), '');

      const report = await runCoverageGateAsync({
        cwd: dir,
        workers: 2,
        includes: ['src/**'],
        excludes: ['**/__tests__/**'],
        testFiles: ['src/__tests__/*.test.ts'],
        isolatedTests: ['src/__tests__/iso.test.ts'],
        asyncRunner: async (args, _cwd, env) => {
          const covDir = env?.['NODE_V8_COVERAGE'];
          calls.push({ args, covDir });
          if (covDir && calls.length === 1) {
            fs.writeFileSync(
              path.join(covDir, 'coverage-1.json'),
              JSON.stringify({
                result: [
                  {
                    url: pathToFileURL(modPath).href,
                    functions: [
                      {
                        functionName: '', ranges: [{
                          startOffset: 0,
                          endOffset: source.length,
                          count: 1,
                        }]
                      },
                      {
                        functionName: 'add', ranges: [{
                          startOffset: 19,
                          endOffset: source.length - 2,
                          count: 1,
                        }]
                      },
                    ],
                  },
                ],
              }),
            );
          }
          return { status: 0, stdout: '', stderr: '' };
        },
      });
      assert.equal(report.ok, true);
      assert.equal(report.testFiles, 3);
      assert.equal(calls.length, 3);
      const shardCalls = calls.filter((c) =>
        c.args.some((a) => a.endsWith('test-isolation=none') || a.includes("isolation: 'none'")),
      );
      const isoCalls = calls.filter((c) => !shardCalls.includes(c));
      assert.equal(shardCalls.length, 2);
      assert.equal(isoCalls.length, 1);
      assert.ok(shardCalls.every((c) => !c.args.includes('src/__tests__/iso.test.ts')));
      assert.ok(shardCalls[0]?.args.includes('src/__tests__/a.test.ts'));
      assert.ok(shardCalls[1]?.args.includes('src/__tests__/b.test.ts'));
      assert.ok(isoCalls[0]?.args.includes('src/__tests__/iso.test.ts'));
      assert.ok(calls.every((c) => Boolean(c.covDir)));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('aggregates real Node V8 coverage across pooled and isolated workers and enforces floors', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cov-real-'));
    try {
      const srcDir = path.join(dir, 'src');
      const testDir = path.join(dir, 'src/__tests__');
      fs.mkdirSync(testDir, { recursive: true });
      fs.writeFileSync(
        path.join(srcDir, 'ops.mjs'),
        'export const pick = (flag) => {\n  if (flag) return 1;\n  return 2;\n};\n',
      );
      fs.writeFileSync(
        path.join(testDir, 't1.test.mjs'),
        "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { pick } from '../ops.mjs';\ntest('t1', () => assert.equal(pick(true), 1));\n",
      );
      fs.writeFileSync(
        path.join(testDir, 't2.test.mjs'),
        "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { pick } from '../ops.mjs';\ntest('t2', () => assert.equal(pick(false), 2));\n",
      );

      const pass = await runCoverageGateAsync({
        cwd: dir,
        workers: 2,
        minLines: 100,
        minBranches: 100,
        minFuncs: 100,
        includes: ['src/**'],
        excludes: ['**/__tests__/**'],
        testFiles: ['src/__tests__/*.test.mjs'],
        isolatedTests: ['src/__tests__/t2.test.mjs'],
      });
      assert.deepEqual(pass.failures, []);
      assert.equal(pass.ok, true);
      assert.deepEqual(pass.totals, { linesPct: 100, branchesPct: 100, funcsPct: 100 });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
