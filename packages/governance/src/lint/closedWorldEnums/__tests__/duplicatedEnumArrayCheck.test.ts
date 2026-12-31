import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkDuplicatedEnumArrays } from '../duplicatedEnumArrayCheck.ts';
import type { ParsedSourceFile } from '../types.ts';

const parseVirtual = (relPath: string, code: string): ParsedSourceFile => ({
  filePath: `/virtual/${relPath}`,
  relPath,
  packageRoot: '/virtual',
  sf: ts.createSourceFile(relPath, code, ts.ScriptTarget.Latest, true),
});

describe('checkDuplicatedEnumArrays', () => {
  it('flags identical string-literal arrays of length >= 2 repeated in the same package', () => {
    const files = [
      parseVirtual('src/a.ts', `export const MODES_A = ['in-band', 'sidecar'];`),
      parseVirtual('src/b.ts', `export const MODES_B = ['in-band', 'sidecar'];`),
    ];

    const hits = checkDuplicatedEnumArrays(ts, files);
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /Duplicated string-literal array/);
  });

  it('ignores single-element arrays and non-string arrays', () => {
    const files = [
      parseVirtual('src/a.ts', `export const ONE = ['only']; export const NUMS = [0, 1];`),
      parseVirtual('src/b.ts', `export const ONE_B = ['only']; export const NUMS_B = [0, 1];`),
    ];

    const hits = checkDuplicatedEnumArrays(ts, files);
    assert.equal(hits.length, 0);
  });
});
