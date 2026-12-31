import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkRequireClosedEnumGuard } from '../requireClosedEnumGuard.ts';

describe('require-closed-enum-guard', () => {
  it('requires Object.freeze enum-object and is<Domain> runtime guard for closed domain unions', () => {
    const naked = ts.createSourceFile('a.ts', `export type LoadState = 'idle' | 'loading';\n`, ts.ScriptTarget.Latest, true);
    assert.equal(checkRequireClosedEnumGuard(ts, naked, 'src/a.ts').length, 1);

    const missingGuard = ts.createSourceFile(
      'a.ts',
      `export const LOAD_STATE = Object.freeze({ IDLE: 'idle', LOADING: 'loading' } as const);\nexport type LoadState = (typeof LOAD_STATE)[keyof typeof LOAD_STATE];\n`,
      ts.ScriptTarget.Latest,
      true,
    );
    assert.equal(checkRequireClosedEnumGuard(ts, missingGuard, 'src/a.ts').length, 1);

    const complete = ts.createSourceFile(
      'a.ts',
      `export const LOAD_STATE = Object.freeze({ IDLE: 'idle', LOADING: 'loading' } as const);\nexport type LoadState = (typeof LOAD_STATE)[keyof typeof LOAD_STATE];\nexport const isLoadState = (v: unknown): v is LoadState => v === LOAD_STATE.IDLE || v === LOAD_STATE.LOADING;\n`,
      ts.ScriptTarget.Latest,
      true,
    );
    assert.deepEqual(checkRequireClosedEnumGuard(ts, complete, 'src/a.ts'), []);
  });
});
