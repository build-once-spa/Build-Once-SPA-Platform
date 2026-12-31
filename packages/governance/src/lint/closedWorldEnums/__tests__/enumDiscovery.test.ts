import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { discoverPackageEnums } from '../enumDiscovery.ts';
import type { ParsedSourceFile } from '../types.ts';

const parseVirtual = (relPath: string, code: string): ParsedSourceFile => ({
  filePath: `/virtual/${relPath}`,
  relPath,
  packageRoot: '/virtual',
  sf: ts.createSourceFile(relPath, code, ts.ScriptTarget.Latest, true),
});

describe('discoverPackageEnums', () => {
  it('discovers closed-world string-literal unions and excludes open-world (string & {}) unions', () => {
    const files = [
      parseVirtual(
        'src/types.ts',
        `
        export type ClosedMode = 'a' | 'b';
        export type OpenMode = 'a' | (string & {});
        export type SingleLit = 'only';
        `,
      ),
    ];

    const { unions } = discoverPackageEnums(ts, files);
    assert.equal(unions.length, 1);
    assert.equal(unions[0]?.typeName, 'ClosedMode');
    assert.deepEqual(unions[0]?.literals, ['a', 'b']);
  });

  it('discovers frozen enum-objects and their derived (typeof OBJ)[keyof typeof OBJ] types', () => {
    const files = [
      parseVirtual(
        'src/enums.ts',
        `
        export const MODE = Object.freeze({ FAST: 'fast', SAFE: 'safe' } as const);
        export type Mode = (typeof MODE)[keyof typeof MODE];
        `,
      ),
    ];

    const { frozenEnums } = discoverPackageEnums(ts, files);
    assert.equal(frozenEnums.length, 1);
    assert.equal(frozenEnums[0]?.objName, 'MODE');
    assert.deepEqual(frozenEnums[0]?.derivedTypeNames, ['Mode']);
    assert.deepEqual(frozenEnums[0]?.values, ['fast', 'safe']);
  });
});
