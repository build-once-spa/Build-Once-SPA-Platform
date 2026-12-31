import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import { runRfcLint } from '#lint/rfcLint.ts';
import { checkStrictClosedParams } from '../strictClosedParamsCheck.ts';

describe('strictClosedParamsCheck', () => {
  it('skips test files and defaults to WARN in runRfcLint before escalating on ERROR', async () => {
    const bad = ts.createSourceFile('a.ts', `export type Bad = 'a' | string;\n`, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkStrictClosedParams(ts, bad, 'src/__tests__/a.test.ts', true), []);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'strict-closed-params-'));
    try {
      fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'src/widened.ts'), `/** Widened union. */\nexport type Widened = 'a' | 'b' | string;\n`);

      const warnRes = await runRfcLint({ rootDir: tmp });
      assert.equal(warnRes.ok, true);
      assert.ok((warnRes.warnings ?? []).some((w) => w.includes('no-union-string-widening')));

      const errRes = await runRfcLint({
        rootDir: tmp,
        strictClosedParams: { mode: INVARIANT_RATCHET_MODE.ERROR },
      });
      assert.equal(errRes.ok, false);
      assert.ok(errRes.violations.some((v) => v.includes('no-union-string-widening')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
