import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_EMPTY_DIRS_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkEmptyDirectories } from '../emptyDirCheck.ts';

describe('checkEmptyDirectories', () => {
  it('flags empty authored directories while respecting allowlist, excludeDirs, and disabled mode', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-empty-dirs-'));
    try {
      fs.mkdirSync(path.join(dir, 'src/empty'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'src/allowed'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'src/populated'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'dist'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/populated/mod.ts'), 'export {};\n');

      const hits = checkEmptyDirectories(dir, {
        ...DEFAULT_EMPTY_DIRS_CONFIG,
        allowlist: ['src/allowed'],
      });
      assert.deepEqual(hits, [{ dir: 'src/empty' }]);

      const disabled = checkEmptyDirectories(dir, { ...DEFAULT_EMPTY_DIRS_CONFIG, enabled: false });
      assert.deepEqual(disabled, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
