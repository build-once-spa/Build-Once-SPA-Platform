import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { runEncapsulationChecks } from '../encapsulationRunner.ts';

describe('runEncapsulationChecks', () => {
  it('combines upwardImportDepth, moduleExports, and unusedSymbols findings', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-encap-run-'));
    try {
      const target = path.join(tmp, 'src/a/b/c/mod.ts');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(
        target,
        "import { unused } from '../../../root.ts';\nexport const a = 1, b = 2, c = 3, d = 4, e = 5;\n",
        'utf8',
      );
      const structure = {
        ...DEFAULT_STRUCTURE_CONFIG,
        upwardImportDepth: {
          ...DEFAULT_STRUCTURE_CONFIG.upwardImportDepth,
          mode: 'error' as const,
          maxDepth: 2,
          newFiles: ['src/a/b/c/mod.ts'],
        },
        moduleExports: {
          ...DEFAULT_STRUCTURE_CONFIG.moduleExports,
          mode: 'error' as const,
          maxValueExports: 4,
          newFiles: ['src/a/b/c/mod.ts'],
        },
        unusedSymbols: {
          ...DEFAULT_STRUCTURE_CONFIG.unusedSymbols,
          mode: 'error' as const,
          newFiles: ['src/a/b/c/mod.ts'],
        },
      };

      const res = runEncapsulationChecks(ts, tmp, [target], structure);
      assert.ok(res.violations.some((v) => v.includes('RFC-001-UPWARD-IMPORT-DEPTH')));
      assert.ok(res.violations.some((v) => v.includes('RFC-001-MODULE-EXPORT-CEILING')));
      assert.ok(res.violations.some((v) => v.includes('RFC-001-NO-UNUSED-IMPORTS')));
      assert.ok(res.violations.some((v) => v.includes('RFC-001-NO-UNUSED-EXPORTS')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
