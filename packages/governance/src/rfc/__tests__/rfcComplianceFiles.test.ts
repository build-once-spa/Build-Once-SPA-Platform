import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { collectComplianceFiles } from '../rfcComplianceFiles.ts';

describe('collectComplianceFiles', () => {
  it('filters explicit files by existence and walks directory in allFiles or non-git fallback mode', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-comp-files-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'dist'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/a.ts'), 'export {};\n');
      fs.writeFileSync(path.join(dir, 'dist/a.js'), '');

      assert.deepEqual(collectComplianceFiles({ rootDir: dir, files: ['src/a.ts', 'src/missing.ts'] }), ['src/a.ts']);
      assert.deepEqual(collectComplianceFiles({ rootDir: dir, allFiles: true, skipDirs: ['dist'] }), ['src/a.ts']);
      assert.deepEqual(collectComplianceFiles({ rootDir: dir, skipDirs: ['dist'] }), ['src/a.ts']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
