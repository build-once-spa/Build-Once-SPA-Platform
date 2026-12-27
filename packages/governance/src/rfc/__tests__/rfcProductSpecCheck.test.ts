import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { validateProductSpecContract } from '../rfcProductSpecCheck.ts';

describe('validateProductSpecContract', () => {
  it('skips cleanly when spec is absent and validates bound invariants when present', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-prod-spec-'));
    try {
      const skipped = validateProductSpecContract(dir);
      assert.equal(skipped.skipped, true);
      assert.equal(skipped.ok, true);

      fs.mkdirSync(path.join(dir, 'spec'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'tests/spec.test.ts'), '// SPEC-BIZ-01\n');
      fs.writeFileSync(path.join(dir, 'spec/product-spec.json'), JSON.stringify({
        schemaVersion: '1.0',
        invariants: [{ id: 'SPEC-BIZ-01', category: 'business', testFile: 'tests/spec.test.ts' }],
      }));

      const okRes = validateProductSpecContract(dir);
      assert.equal(okRes.skipped, false);
      assert.equal(okRes.ok, true);
      assert.equal(okRes.blockingChecked, 1);

      fs.writeFileSync(path.join(dir, 'spec/product-spec.json'), '{bad json');
      assert.equal(validateProductSpecContract(dir).ok, false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
