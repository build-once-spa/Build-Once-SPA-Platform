import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG } from '#config/defaults/encapsulationDefaults.ts';
import { checkUpwardImportDepth } from '../upwardImportDepthCheck.ts';

function writeTmp(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-upward-depth-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('checkUpwardImportDepth', () => {
  it('flags files exceeding maxDepth 2 and allows <= 2 levels or warns in warn mode', () => {
    const tmp = writeTmp({
      'src/a/b/c/deep.ts': "import { ok } from '../../shared.ts';\nimport { bad } from '../../../root.ts';\nexport const v = [ok, bad];\n",
      'src/a/shared.ts': 'export const ok = 1;\n',
      'src/root.ts': 'export const bad = 2;\n',
    });

    try {
      const files = ['src/a/b/c/deep.ts', 'src/a/shared.ts', 'src/root.ts'].map((f) => path.join(tmp, f));
      const errRes = checkUpwardImportDepth(ts, tmp, files, {
        ...DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG,
        mode: 'error',
        maxDepth: 2,
        newFiles: ['src/a/b/c/deep.ts'],
      });
      assert.equal(errRes.warnings.length, 0);
      assert.equal(errRes.violations.length, 1);
      assert.ok(errRes.violations[0]?.includes('../../../root.ts') && errRes.violations[0]?.includes('RFC-001-UPWARD-IMPORT-DEPTH'));

      const warnRes = checkUpwardImportDepth(ts, tmp, files, {
        ...DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG,
        mode: 'warn',
        maxDepth: 2,
        newFiles: ['src/a/b/c/deep.ts'],
      });
      assert.equal(warnRes.violations.length, 0);
      assert.equal(warnRes.warnings.length, 1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
