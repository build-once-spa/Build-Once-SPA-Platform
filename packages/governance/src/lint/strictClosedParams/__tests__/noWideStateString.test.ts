import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkNoWideStateString } from '../noWideStateString.ts';

describe('no-wide-state-string', () => {
  it('flags finite state/lifecycle fields and params typed as raw string', () => {
    const bad = ts.createSourceFile(
      'a.ts',
      `export interface Opts { readonly status: string; readonly playMethod: string; }\nexport const f = (phase: string, action: string, label: string): void => { void phase; void action; void label; };\n`,
      ts.ScriptTarget.Latest,
      true,
    );
    const hits = checkNoWideStateString(ts, bad, 'src/a.ts');
    assert.equal(hits.length, 4);
    assert.ok(hits.every((h) => h.includes('no-wide-state-string')));

    const good = ts.createSourceFile('a.ts', `export type Phase = 'idle' | 'ready';\nexport const f = (phase: Phase, label: string): void => { void phase; void label; };\n`, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkNoWideStateString(ts, good, 'src/a.ts'), []);
  });
});
