import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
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
        emptyDirs: { enabled: true, mode: 'audit', excludeDirs: [], allowlist: [] },
      });

      assert.equal(report.ok, false);
      assert.equal(report.filesScanned, 1);
      assert.ok(report.violations.some((v) => v.includes('forbidden framework import "react"')));
      assert.ok(report.violations.some((v) => v.includes('explicit any')));
      assert.ok(report.warnings?.some((w) => w.includes('src/empty: empty directory')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
