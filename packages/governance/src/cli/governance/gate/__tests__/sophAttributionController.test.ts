import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

describe('sophAttributionController', () => {
  it('writes JSON/MD/CSV artifacts and enforces fail-closed exit codes on regression or bad input', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-soph-'));
    try {
      const validFile = path.join(dir, 'valid.json');
      fs.writeFileSync(
        validFile,
        JSON.stringify({
          schemaVersion: '1.0',
          scope: 'cli-smoke',
          firstAuthorMap: { 'src/core.ts': 'alice' },
          changes: [{
            filePath: 'src/core.ts',
            authorId: 'bob',
            isNewFile: false,
            sophDelta: 4,
          }],
        }),
      );

      const passRes = await dispatchGovernanceCli(
        [
          'soph-attribution',
          '--input',
          'valid.json',
          '--json',
          'out.json',
          '--md',
          'out.md',
          '--csv',
          'out.csv',
        ],
        { cwd: dir },
      );
      assert.equal(passRes.ok, true);
      assert.equal(passRes.statusCode, 200);
      assert.equal(fs.existsSync(path.join(dir, 'out.json')), true);
      assert.equal(fs.existsSync(path.join(dir, 'out.md')), true);
      assert.equal(fs.existsSync(path.join(dir, 'out.csv')), true);

      const regFile = path.join(dir, 'regression.json');
      fs.writeFileSync(
        regFile,
        JSON.stringify({
          scope: 'cli-regression',
          firstAuthorMap: { 'src/core.ts': 'alice' },
          changes: [{
            filePath: 'src/core.ts',
            authorId: 'bob',
            isNewFile: false,
            sophDelta: -3,
          }],
        }),
      );

      const failRes = await dispatchGovernanceCli(
        [
          'soph-attribution',
          '--input',
          'regression.json',
          '--fail-on-regression',
          '--format',
          'csv',
        ],
        { cwd: dir },
      );
      assert.equal(failRes.ok, false);
      assert.equal(failRes.statusCode, 422);

      const missingRes = await dispatchGovernanceCli(['soph-attribution'], { cwd: dir });
      assert.equal(missingRes.ok, false);
      assert.equal(missingRes.exitCode, 2);

      const notFoundRes = await dispatchGovernanceCli(['soph-attribution', '--input', 'missing.json'], { cwd: dir });
      assert.equal(notFoundRes.ok, false);
      assert.equal(notFoundRes.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
