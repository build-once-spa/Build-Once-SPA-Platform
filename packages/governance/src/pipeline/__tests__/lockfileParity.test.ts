import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkOfflineLockfileParity } from '../lockfileParity.ts';

describe('lockfileParity', () => {
  it('passes when workspace dependencies match lockfile and fails on missing/mismatch', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-lock-'));
    try {
      fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ dependencies: { zod: '^3.22.0' } }));
      fs.writeFileSync(
        path.join(tmp, 'package-lock.json'),
        JSON.stringify({ packages: { '': { name: 'root' }, 'node_modules/zod': { version: '3.23.8' } } }),
      );
      const ok = checkOfflineLockfileParity(tmp);
      assert.equal(ok.ok, true);
      assert.equal(ok.checkedDependencies, 1);

      fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ dependencies: { zod: '^4.0.0', missing: '1.0.0' } }));
      const fail = checkOfflineLockfileParity(tmp);
      assert.equal(fail.ok, false);
      assert.equal(fail.findings.length, 2);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
