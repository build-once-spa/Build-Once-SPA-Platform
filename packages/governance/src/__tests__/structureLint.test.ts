import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  DEFAULT_GOVERNANCE_CONFIG,
  DEFAULT_LINT_CONFIG,
  DEFAULT_STRUCTURE_CONFIG,
  dispatchGovernanceCli,
  mergeGovernanceConfig,
  runRfcLint,
} from '../index.ts';
import type { RfcLintReport } from '../index.ts';

async function withTempWorkspace(run: (tmpDir: string) => Promise<void>): Promise<void> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-struct-lint-'));
  try {
    await run(tmpDir);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

describe('configurable lint.structure checks', () => {
  it('defaults to mode off and merges structure overrides cleanly', () => {
    assert.equal(DEFAULT_LINT_CONFIG.structure.mode, 'off');
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      lint: { structure: { mode: 'enforce', softMaxLoc: 120, maxFilesPerDir: 10 } },
    });
    assert.equal(merged.lint.structure.mode, 'enforce');
    assert.equal(merged.lint.structure.softMaxLoc, 120);
    assert.equal(merged.lint.structure.maxFilesPerDir, 10);
    assert.equal(merged.lint.structure.requireBarrels, true);
  });

  it('detects LOC violations, missing barrels, sibling shims, multiple classes, flat sprawl, tsconfig gaps, and top-level unit tests', async () => {
    await withTempWorkspace(async (tmpDir) => {
      await fs.mkdir(path.join(tmpDir, 'src', 'widgets'), { recursive: true });
      await fs.mkdir(path.join(tmpDir, 'src', 'foo'), { recursive: true });
      await fs.mkdir(path.join(tmpDir, 'src', 'utils', '__tests__'), { recursive: true });
      await fs.mkdir(path.join(tmpDir, 'tests'), { recursive: true });

      const overSoft = Array.from({ length: 160 }, (_, idx) => `export const N_${idx} = ${idx};`).join('\n');
      await fs.writeFile(path.join(tmpDir, 'src', 'widgets', 'big.ts'), `${overSoft}\n`);
      await fs.writeFile(path.join(tmpDir, 'src', 'widgets', 'twoClasses.ts'), 'export class Alpha {}\nexport class Beta {}\n');
      await fs.writeFile(path.join(tmpDir, 'src', 'foo.ts'), 'export const FOO = 1;\n');
      await fs.writeFile(path.join(tmpDir, 'src', 'foo', 'index.ts'), 'export const FOO_CHILD = 2;\n');
      await fs.writeFile(path.join(tmpDir, 'src', 'utils', 'index.ts'), 'export const ok = 1;\n');
      await fs.writeFile(path.join(tmpDir, 'src', 'utils', '__tests__', 'math.test.ts'), 'export {};\n');
      await fs.writeFile(path.join(tmpDir, 'tests', 'mathUnit.test.ts'), 'export {};\n');
      await fs.writeFile(path.join(tmpDir, 'tests', 'liveBrowserE2E.test.ts'), 'export {};\n');
      await fs.writeFile(
        path.join(tmpDir, 'tsconfig.json'),
        JSON.stringify({ compilerOptions: { strict: true, noUncheckedIndexedAccess: true } }),
      );

      const offReport = await runRfcLint({ rootDir: tmpDir });
      assert.equal(offReport.ok, true);

      const auditReport = await runRfcLint({
        rootDir: tmpDir,
        structure: { ...DEFAULT_STRUCTURE_CONFIG, mode: 'audit', maxFilesPerDir: 1 },
      });
      assert.equal(auditReport.ok, true);
      assert.equal(auditReport.violations.length, 0);
      assert.ok((auditReport.warnings?.length ?? 0) >= 6);

      const enforceReport = await runRfcLint({
        rootDir: tmpDir,
        structure: { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce', maxFilesPerDir: 1 },
      });
      assert.equal(enforceReport.ok, false);
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-001-MODULARITY-TARGET')));
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-001-ONE-CLASS-PER-FILE')));
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-001-BARREL-EXPORTS')));
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-001-NO-SIBLING-SHIMS')));
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-001-COHESIVE-DIR-BOUNDARIES')));
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-001-COLOCATED-UNIT-TESTS') && v.includes('mathUnit.test.ts')));
      assert.equal(enforceReport.violations.some((v) => v.includes('liveBrowserE2E.test.ts')), false);
      assert.equal(enforceReport.violations.some((v) => v.includes('math.test.ts')), false);
      assert.ok(enforceReport.violations.some((v) => v.includes('exactOptionalPropertyTypes') && v.includes('RFC-001-STRICT-TSCONFIG')));
    });
  });

  it('passes cleanly on compliant layout and supports --strict-all CLI flag', async () => {
    await withTempWorkspace(async (tmpDir) => {
      await fs.mkdir(path.join(tmpDir, 'src', 'core', '__tests__'), { recursive: true });
      await fs.mkdir(path.join(tmpDir, 'tests'), { recursive: true });
      await fs.writeFile(path.join(tmpDir, 'src', 'core', 'index.ts'), 'export class Service { ok = true; }\n');
      await fs.writeFile(path.join(tmpDir, 'src', 'core', '__tests__', 'service.test.ts'), 'export {};\n');
      await fs.writeFile(path.join(tmpDir, 'tests', 'appIntegration.test.ts'), 'export {};\n');
      await fs.writeFile(
        path.join(tmpDir, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: {
            strict: true,
            noUncheckedIndexedAccess: true,
            exactOptionalPropertyTypes: true,
            noImplicitReturns: true,
            noPropertyAccessFromIndexSignature: true,
            verbatimModuleSyntax: true,
          },
        }),
      );

      const cleanRes = await dispatchGovernanceCli(['lint', '--root', tmpDir, '--strict-all']);
      assert.equal(cleanRes.ok, true);
      assert.deepEqual((cleanRes.body.data as RfcLintReport).violations, []);

      await fs.writeFile(path.join(tmpDir, 'src', 'core', 'bad.ts'), 'export function f(x: string[]): string { return x[0]!; }\n');
      const failRes = await dispatchGovernanceCli(['lint', '--root', tmpDir, '--strict-all']);
      assert.equal(failRes.ok, false);
      assert.ok((failRes.body.data as RfcLintReport).violations.some((v) => v.includes('RFC-001-NO-NON-NULL')));
    });
  });
});
