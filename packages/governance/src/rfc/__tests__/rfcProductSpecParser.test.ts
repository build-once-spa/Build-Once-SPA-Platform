import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { isSpecRecord, specFail, validateInvariantEntry } from '../rfcProductSpecParser.ts';

describe('rfcProductSpecParser', () => {
  it('validates invariant IDs, categories, legacy aliases, and path traversal bounds', () => {
    assert.equal(isSpecRecord({ a: 1 }), true);
    assert.equal(isSpecRecord([]), false);
    assert.equal(specFail('msg').ruleId, 'RFC-005-PRODUCT-SPEC-CONTRACT');

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-spec-parser-'));
    try {
      fs.writeFileSync(path.join(dir, 't.test.ts'), '// SPEC-BIZ-1\n');
      const seen = new Set<string>();
      const cache = new Map<string, string | null>();

      const valid = validateInvariantEntry(dir, {
        id: 'SPEC-BIZ-1',
        category: 'business-logic',
        verification: { testFile: 't.test.ts', testTag: 'SPEC-BIZ-1' },
      }, 0, seen, cache);
      assert.equal(valid.checked, true);
      assert.deepEqual(valid.violations, []);

      const escapeAttempt = validateInvariantEntry(dir, {
        id: 'SPEC-VIS-2',
        category: 'business',
        testFile: '../outside.test.ts',
      }, 1, seen, cache);
      assert.equal(escapeAttempt.violations.length, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
