import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { collectLintExtended } from '../repoExtendedLint.ts';

describe('repoExtendedLint', () => {
  it('groups lint violations/warnings by rule and counts *Like interfaces', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ext-lint-'));
    try {
      const srcFile = path.join(tmp, 'sample.ts');
      const testFile = path.join(tmp, 'sample.test.ts');
      fs.writeFileSync(srcFile, 'export interface FooLike { readonly a: string; }\n');
      fs.writeFileSync(testFile, 'export interface IgnoredLike { readonly b: string; }\n');

      const res = await collectLintExtended(tmp, [srcFile, testFile], async () => ({
        ok: false,
        violations: ['a.ts:1: bad (RFC-001-NO-NON-NULL)'],
        warnings: ['b.ts:2: Reflect.get() any-escape'],
      }));

      assert.equal(res.lintOk, false);
      assert.equal(res.violationCount, 1);
      assert.equal(res.warningCount, 1);
      assert.equal(res.violationsByRule['RFC-001-NO-NON-NULL'], 1);
      assert.equal(res.warningsByRule['RFC-001-NO-REFLECT-ANY-ESCAPE'], 1);
      assert.equal(res.likeInterfaceCount, 1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
