import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { handleContextCoverageCommand } from '../contextCoverageController.ts';

describe('agentic cli contextCoverageController', () => {
  it('validates coverage settings and detects clean vs uncovered files', () => {
    const text = (v: string) => v;
    assert.equal(handleContextCoverageCommand(process.cwd(), null, text).statusCode, 400);
    assert.equal(
      handleContextCoverageCommand(
        process.cwd(),
        { sourceDirs: [], sourceExtensions: ['.md'], archives: [] },
        text,
      ).statusCode,
      400,
    );

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cov-'));
    try {
      fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'docs/a.md'), '- **Rule alpha** must pass\n');
      fs.writeFileSync(path.join(dir, 'ARCHIVE.md'), '- **Rule alpha** must pass\n');

      const res = handleContextCoverageCommand(
        dir,
        {
          sourceDirs: ['docs'],
          sourceExtensions: ['.md'],
          archives: [{ name: 'arch', file: 'ARCHIVE.md' }],
        },
        text,
      );
      assert.equal(res.statusCode, 200);
      assert.equal(res.ok, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
