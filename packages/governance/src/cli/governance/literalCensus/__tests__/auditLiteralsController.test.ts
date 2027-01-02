import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

describe('audit-literals CLI controller', () => {
  it('dispatches audit-literals, supports --repo, --classes, --top, --format, and --markdown-out', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-literals-cli-'));
    try {
      const repoDir = path.join(tmp, 'repo');
      fs.mkdirSync(repoDir, { recursive: true });
      fs.writeFileSync(path.join(repoDir, 'index.ts'), "const x = 9000; const y = 'GET';\n");
      const outFile = path.join(tmp, 'out', 'census.md');

      const res = await dispatchGovernanceCli([
        'audit-literals',
        '--repo',
        `demo=${repoDir}`,
        '--top',
        '5',
        '--format',
        'markdown',
        '--markdown-out',
        outFile,
      ]);

      assert.equal(res.ok, true);
      assert.equal(res.statusCode, 200);
      assert.equal(fs.existsSync(outFile), true);
      assert.match(fs.readFileSync(outFile, 'utf8'), /demo/);

      const badFormat = await dispatchGovernanceCli(['audit-literals', '--format', 'xml']);
      assert.equal(badFormat.ok, false);
      assert.equal(badFormat.statusCode, 400);

      const badClass = await dispatchGovernanceCli(['audit-literals', '--classes', 'BOGUS_CLASS']);
      assert.equal(badClass.ok, false);
      assert.equal(badClass.statusCode, 400);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
