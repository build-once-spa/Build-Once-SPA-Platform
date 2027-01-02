import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  dispatchGovernanceCli,
  expandSimpleGlob,
  parseCoverageTotals,
  runCoverageGate,
  runRfcLint,
} from '../index.ts';
import type { RfcLintReport } from '../index.ts';

describe('deploy-cli governance: RFC-001 AST lint', () => {
  it('should pass when TypeScript modules satisfy strict typing and §7.5 readability rules', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-lint-ok-'));
    try {
      await fs.writeFile(
        path.join(tmpDir, 'clean.ts'),
        [
          '/** Clean sample configuration object. */',
          'export const SAMPLE_CFG = Object.freeze({ retries: 3 });',
          '',
          '/** Clean sample contract. */',
          'export interface SampleInput { readonly id: string; }',
          '',
          'export function formatId(input: SampleInput): string {',
          '  return input.id.trim();',
          '}',
          '',
        ].join('\n'),
      );

      const res = await dispatchGovernanceCli(['lint', '--root', tmpDir, '--no-frameworks']);
      assert.equal(res.ok, true);
      assert.equal(res.statusCode, 200);
      assert.deepEqual(res.body.data, { ok: true, filesScanned: 1, violations: [] });
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('should detect explicit any, framework imports, navigator.userAgent, direct store reads, missing JSDoc, and dense blocks', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-lint-bad-'));
    try {
      await fs.writeFile(
        path.join(tmpDir, 'bad.ts'),
        [
          '// @ts' + '-ignore',
          "import React from 'react';",
          'export interface MissingDoc { value: any; }',
          'export type MissingTypeDoc = { ok: boolean };',
          'export const UNDOC_OBJ = { a: 1 };',
          'export function denseBad(store: { getState: () => { user: string } }): string {',
          '  const ua = navigator.userAgent;',
          '  const u = store.getState().user;',
          '  const castVal = (ua as ' + 'unknown as number);',
          '  const a = 1;',
          '  const b = 2;',
          '  const c = 3;',
          '  const d = 4;',
          '  return `${React}${u}${castVal}${a}${b}${c}${d}`;',
          '}',
          '',
        ].join('\n'),
      );

      const res = await dispatchGovernanceCli(['lint', '--root', tmpDir, '--no-frameworks']);
      assert.equal(res.ok, false);
      assert.equal(res.statusCode, 422);

      const { violations } = res.body.data as RfcLintReport;
      assert.ok(violations.some((v) => v.includes('forbidden ts suppression')));
      assert.ok(violations.some((v) => v.includes('explicit any keyword')));
      assert.ok(violations.some((v) => v.includes('forbidden framework import')));
      assert.ok(violations.some((v) => v.includes('navigator.userAgent')));
      assert.ok(violations.some((v) => v.includes('direct store.getState()')));
      assert.ok(violations.some((v) => v.includes('as unknown as')));
      assert.ok(violations.some((v) => v.includes('missing descriptive JSDoc')));
      assert.ok(violations.some((v) => v.includes('dense statement block')));
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('should detect silent empty catch blocks and direct process.env access inside controllers (RFC-001 v2.5)', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-lint-v25-'));
    try {
      await fs.mkdir(path.join(tmpDir, 'src', 'controllers'), { recursive: true });
      await fs.writeFile(
        path.join(tmpDir, 'src', 'controllers', 'leakyController.ts'),
        [
          'export function handleRequest(): string {',
          '  try {',
          '    return process.env.API_SECRET ?? "";',
          '  } catch {}',
          '  return "";',
          '}',
          '',
        ].join('\n'),
      );

      const res = await dispatchGovernanceCli(['lint', '--root', tmpDir]);
      assert.equal(res.ok, false);
      assert.equal(res.statusCode, 422);

      const { violations } = res.body.data as RfcLintReport;
      assert.ok(violations.some((v) => v.includes('silent empty catch block')));
      assert.ok(violations.some((v) => v.includes('direct process.env access inside controllers/')));
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('should fail fast when rootDir does not exist', async () => {
    await assert.rejects(
      () => runRfcLint({ rootDir: path.join(os.tmpdir(), 'bosp-nonexistent-dir-9999') }),
      /Lint root directory does not exist/,
    );
  });
});

describe('deploy-cli governance: coverage-gate', () => {
  it('should parse Node coverage summary totals and return null when absent', () => {
    const sample = 'ℹ all files | 91.25 | 84.50 | 88.00 |';
    assert.deepEqual(parseCoverageTotals(sample), {
      linesPct: 91.25,
      branchesPct: 84.5,
      funcsPct: 88,
    });
    assert.equal(parseCoverageTotals('no table here'), null);
  });

  it('should expand simple globs and enforce pass/fail safety floors via injected runner', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-cov-'));
    try {
      await fs.mkdir(path.join(tmpDir, 'tests'), { recursive: true });
      await fs.writeFile(path.join(tmpDir, 'tests', 'a.test.mjs'), '// test');

      const matched = expandSimpleGlob('tests/*.test.mjs', tmpDir);
      assert.deepEqual(matched, [path.join('tests', 'a.test.mjs')]);
      assert.deepEqual(expandSimpleGlob('tests/a.test.mjs', tmpDir), ['tests/a.test.mjs']);
      assert.deepEqual(expandSimpleGlob('tests/missing.test.mjs', tmpDir), []);

      const passReport = runCoverageGate({
        cwd: tmpDir,
        minLines: 80,
        minBranches: 75,
        minFuncs: 80,
        includes: ['src/**'],
        testFiles: ['tests/*.test.mjs'],
        runner: () => ({
          status: 0,
          stdout: 'ℹ all files | 90.00 | 82.00 | 85.00 |',
          stderr: '',
        }),
      });
      assert.equal(passReport.ok, true);
      assert.equal(passReport.failures.length, 0);

      const failFloor = runCoverageGate({
        cwd: tmpDir,
        minLines: 80,
        minBranches: 75,
        minFuncs: 80,
        testFiles: ['tests/*.test.mjs'],
        runner: () => ({
          status: 0,
          stdout: 'ℹ all files | 70.00 | 60.00 | 50.00 |',
          stderr: '',
        }),
      });
      assert.equal(failFloor.ok, false);
      assert.equal(failFloor.failures.length, 3);

      const failRunner = runCoverageGate({
        cwd: tmpDir,
        testFiles: ['tests/*.test.mjs'],
        runner: () => ({ status: 1, stdout: '', stderr: 'boom' }),
      });
      assert.equal(failRunner.ok, false);
      assert.ok(failRunner.failures[0]?.includes('test exit=1'));

      const noFiles = runCoverageGate({ cwd: tmpDir, testFiles: ['none/*.mjs'] });
      assert.equal(noFiles.ok, false);
      assert.deepEqual(noFiles.failures, ['zero test files matched']);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('should dispatch coverage-gate through CLI router and reject missing --tests flag', async () => {
    const missingRes = await dispatchGovernanceCli(['coverage-gate'], { cwd: os.tmpdir() });
    assert.equal(missingRes.ok, false);
    assert.equal(missingRes.statusCode, 400);

    const okRes = await dispatchGovernanceCli(
      [
        'coverage-gate',
        '--tests',
        'tests/*.test.mjs',
        '--min-lines',
        '85',
        '--include',
        'src/**',
      ],
      {
        serviceOverrides: {
          runCoverageGate: () => ({
            ok: true,
            testFiles: 2,
            totals: { linesPct: 92, branchesPct: 86, funcsPct: 90 },
            thresholds: { lines: 85, branches: 75, functions: 80 },
            failures: [],
          }),
        },
      },
    );
    assert.equal(okRes.ok, true);
    assert.equal(okRes.statusCode, 200);

    const failRes = await dispatchGovernanceCli(
      ['coverage-gate', '--tests', 'tests/*.test.mjs'],
      {
        serviceOverrides: {
          runCoverageGate: () => ({
            ok: false,
            testFiles: 1,
            totals: { linesPct: 50, branchesPct: 50, funcsPct: 50 },
            thresholds: { lines: 80, branches: 75, functions: 80 },
            failures: ['lines 50% < 80%'],
          }),
        },
      },
    );
    assert.equal(failRes.ok, false);
    assert.equal(failRes.statusCode, 422);
  });
});
