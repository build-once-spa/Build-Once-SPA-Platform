import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_FUNCTIONS_CONFIG, DEFAULT_PLACEMENT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { runRfcLint } from '../rfcLint.ts';

describe('runRfcLint', () => {
  it('throws when rootDir does not exist and aggregates AST + framework + emptyDir findings', async () => {
    await assert.rejects(() => runRfcLint({ rootDir: '/tmp/nonexistent-bosp-lint-dir-xyz' }), /does not exist/);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rfc-lint-'));
    try {
      fs.mkdirSync(path.join(dir, 'src/empty'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/app.ts'), "import React from 'react';\nexport const x: any = React;\n");

      const report = await runRfcLint({
        rootDir: dir,
        noFrameworks: true,
        emptyDirs: {
          enabled: true,
          mode: 'audit',
          excludeDirs: [],
          allowlist: [],
        },
      });

      assert.equal(report.ok, false);
      assert.equal(report.filesScanned, 1);
      assert.ok(report.violations.some((v) => v.includes('forbidden framework import "react"')));
      assert.ok(report.violations.some((v) => v.includes('explicit any')));
      assert.ok(report.warnings?.some((w) => w.includes('src/empty: empty directory')));

      fs.writeFileSync(path.join(dir, 'src/dom.ts'), 'export const href = (): string => window.location.href;\n');
      const warnPlacement = await runRfcLint({
        rootDir: dir,
        placement: { ...DEFAULT_PLACEMENT_CONFIG, mode: 'warn', environment: 'isomorphic-pure' },
      });
      assert.ok(warnPlacement.warnings?.some((w) => w.includes('RFC-001-DETERMINISTIC-MODULE-PLACEMENT')));

      const enforcePlacement = await runRfcLint({
        rootDir: dir,
        placement: { ...DEFAULT_PLACEMENT_CONFIG, mode: 'enforce', environment: 'isomorphic-pure' },
      });
      assert.equal(enforcePlacement.ok, false);
      assert.ok(enforcePlacement.violations.some((v) => v.includes('RFC-001-DETERMINISTIC-MODULE-PLACEMENT')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('ratchets newly added TS files via resolveNewlyAddedTsFiles when functions.newFilesStrictness is configured', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rfc-fn-ratchet-'));
    try {
      const git = (...args: string[]) => execFileSync('git', ['-C', dir, ...args], { stdio: 'ignore' });
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/existing.ts'), 'export function keepLegacy(x: number): number { return x + 1; }\n');
      git('init');
      git('config', 'user.email', 'test@example.com');
      git('config', 'user.name', 'Test');
      git('add', 'src/existing.ts');
      git('commit', '-m', 'init');
      git('branch', '-M', 'main');
      fs.writeFileSync(path.join(dir, 'src/added.ts'), 'export function addedDecl(x: number): number { return x + 2; }\n');

      const report = await runRfcLint({
        rootDir: dir,
        functions: {
          ...DEFAULT_FUNCTIONS_CONFIG,
          mode: 'enforce',
          strictness: 0.25,
          newFilesStrictness: 1.0,
          baseRef: 'main',
        },
      });
      assert.equal(report.ok, false);
      assert.equal(report.violations.some((v) => v.includes('src/existing.ts')), false);
      assert.ok(report.violations.some((v) => v.includes('src/added.ts') && v.includes('strictness=1')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
