import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  pickTargetString,
  readJsonMap,
  resolveFileCandidate,
  toObjectMap,
} from '../specifierHelpers.ts';

describe('specifierHelpers', () => {
  it('parses JSON maps, selects export conditions, and resolves dist/*.js back to src/*.ts', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-spec-help-'));
    try {
      const srcFile = path.join(tmp, 'src/mod.ts');
      fs.mkdirSync(path.dirname(srcFile), { recursive: true });
      fs.writeFileSync(srcFile, 'export const x = 1;\n', 'utf8');
      const pkgPath = path.join(tmp, 'package.json');
      fs.writeFileSync(pkgPath, '{"name":"demo"}\n', 'utf8');

      assert.equal(toObjectMap([]), null);
      assert.equal(readJsonMap(pkgPath)?.get('name'), 'demo');
      assert.equal(pickTargetString({ import: './dist/mod.js' }), './dist/mod.js');
      assert.equal(resolveFileCandidate(tmp, './dist/mod.js'), srcFile);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
