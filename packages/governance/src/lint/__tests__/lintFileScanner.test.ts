import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_LINT_CONFIG, DEFAULT_STRICT_HYGIENE_CONFIG, DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { lintSingleFile } from '../lintFileScanner.ts';

describe('lintSingleFile', () => {
  it('routes strictHygiene hits to warnings in audit mode and violations in enforce mode', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-lint-file-'));
    try {
      const file = path.join(dir, 'src/mod.ts');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, '/** Docs */\nexport function f(x?: string): number { return x!.length; }\n');

      const auditRes = lintSingleFile(ts, file, dir, {
        skipDirs: new Set(),
        allowedCastFiles: new Set(),
        forbiddenImports: [],
        platformDirs: ['platform'],
        selectorDirs: ['selectors'],
        controllerDirs: ['controllers'],
        readability: DEFAULT_LINT_CONFIG.readability,
        strictHygiene: { ...DEFAULT_STRICT_HYGIENE_CONFIG, mode: 'audit' },
        structure: { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce' },
      });
      assert.equal(auditRes.violations.length, 0);
      assert.equal(auditRes.warnings.length, 1);
      assert.equal(auditRes.metric.loc, 2);
      assert.equal(auditRes.metric.rawLoc, 3);

      const enforceRes = lintSingleFile(ts, file, dir, {
        skipDirs: new Set(),
        allowedCastFiles: new Set(),
        forbiddenImports: [],
        platformDirs: ['platform'],
        selectorDirs: ['selectors'],
        controllerDirs: ['controllers'],
        readability: DEFAULT_LINT_CONFIG.readability,
        strictHygiene: { ...DEFAULT_STRICT_HYGIENE_CONFIG, mode: 'enforce' },
        structure: undefined,
      });
      assert.equal(enforceRes.violations.length, 1);
      assert.equal(enforceRes.warnings.length, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
