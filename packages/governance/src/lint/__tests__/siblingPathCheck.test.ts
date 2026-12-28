import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_SIBLING_PATHS_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkSiblingRepoPaths } from '../siblingPathCheck.ts';

describe('checkSiblingRepoPaths', () => {
  it('flags relative and absolute sibling-repo paths while respecting excludeGlobs and allowedFiles', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-sibling-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'src/__tests__'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/bad.ts'), "const p = '../engineering-rfcs/rules/rfc-manifest.json';\n");
      fs.writeFileSync(path.join(dir, 'src/__tests__/ok.test.ts'), "const p = '../engineering-rfcs/rules';\n");

      const hits = checkSiblingRepoPaths(dir, DEFAULT_SIBLING_PATHS_CONFIG);
      assert.equal(hits.length, 1);
      assert.equal(hits[0]?.file, 'src/bad.ts');

      const allowed = checkSiblingRepoPaths(dir, { ...DEFAULT_SIBLING_PATHS_CONFIG, allowedFiles: ['src/bad.ts'] });
      assert.deepEqual(allowed, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
