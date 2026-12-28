import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  isVerbosityLevel,
  readJsonConfigObject,
  writeJsonConfigAtomic,
} from '../jsonFileIo.ts';

describe('harnessConfig/jsonFileIo (#442)', () => {
  it('validates verbosity levels and handles missing, invalid, and valid JSON files', () => {
    assert.equal(isVerbosityLevel('low'), true);
    assert.equal(isVerbosityLevel('medium'), true);
    assert.equal(isVerbosityLevel('high'), true);
    assert.equal(isVerbosityLevel('verbose'), false);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-jsonio-'));
    try {
      const missingPath = path.join(dir, 'missing.json');
      assert.deepEqual(readJsonConfigObject(missingPath), { status: 'missing' });

      const arrayPath = path.join(dir, 'array.json');
      fs.writeFileSync(arrayPath, '["not", "an", "object"]', 'utf8');
      assert.equal(readJsonConfigObject(arrayPath).status, 'invalid-json');

      const brokenPath = path.join(dir, 'broken.json');
      fs.writeFileSync(brokenPath, '{invalid', 'utf8');
      assert.equal(readJsonConfigObject(brokenPath).status, 'invalid-json');

      const targetPath = path.join(dir, 'nested', 'cfg.json');
      writeJsonConfigAtomic(targetPath, { verbosity: 'high', count: 2 });
      const loaded = readJsonConfigObject(targetPath);
      assert.equal(loaded.status, 'ok');
      if (loaded.status === 'ok') {
        assert.deepEqual(loaded.data, { verbosity: 'high', count: 2 });
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
