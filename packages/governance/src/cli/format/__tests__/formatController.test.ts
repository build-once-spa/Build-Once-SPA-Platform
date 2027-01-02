import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

describe('formatController', () => {
  it('reports unformatted files under --check and formats them under --write', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-format-'));
    try {
      const target = path.join(tmpDir, 'sample.ts');
      fs.writeFileSync(target, 'const [a, b] = [1, 2];\nconst c = a + b;\n', 'utf8');

      const checkBefore = await dispatchGovernanceCli([
        'format',
        '--check',
        '--root',
        tmpDir,
        'sample.ts',
      ]);
      assert.equal(checkBefore.ok, false);
      assert.equal(checkBefore.statusCode, 422);

      const writeRes = await dispatchGovernanceCli([
        'format',
        '--write',
        '--root',
        tmpDir,
        'sample.ts',
      ]);
      assert.equal(writeRes.ok, true);

      const checkAfter = await dispatchGovernanceCli([
        'format',
        '--check',
        '--root',
        tmpDir,
        'sample.ts',
      ]);
      assert.equal(checkAfter.ok, true);
      assert.ok(fs.readFileSync(target, 'utf8').includes('const a = 1;'));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
