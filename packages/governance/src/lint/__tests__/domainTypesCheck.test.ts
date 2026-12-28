import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkDomainTypeModuleFile, checkTypeBarrelReExports } from '../domainTypesCheck.ts';

describe('domainTypesCheck', () => {
  it('flags ad-hoc *Types.ts, runtime statements in types.ts, and empty type modules', () => {
    const adHocSf = ts.createSourceFile('src/fooTypes.ts', 'export interface Foo { id: string }\n', ts.ScriptTarget.Latest, true);
    const adHocHits = checkDomainTypeModuleFile(ts, adHocSf, 'src/fooTypes.ts', DEFAULT_STRUCTURE_CONFIG);
    assert.ok(adHocHits.some((h) => h.includes('ad-hoc *Types.ts')));

    const dirtySf = ts.createSourceFile('src/types.ts', 'export const x = 1;\n', ts.ScriptTarget.Latest, true);
    const dirtyHits = checkDomainTypeModuleFile(ts, dirtySf, 'src/types.ts', DEFAULT_STRUCTURE_CONFIG);
    assert.ok(dirtyHits.some((h) => h.includes('runtime statement in leaf-only type module')));

    const emptySf = ts.createSourceFile('src/types.ts', 'import type { X } from "./x.ts";\n', ts.ScriptTarget.Latest, true);
    const emptyHits = checkDomainTypeModuleFile(ts, emptySf, 'src/types.ts', DEFAULT_STRUCTURE_CONFIG);
    assert.ok(emptyHits.some((h) => h.includes('empty boilerplate type module')));

    const cleanSf = ts.createSourceFile('src/types.ts', 'export interface Clean { ok: boolean }\n', ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkDomainTypeModuleFile(ts, cleanSf, 'src/types.ts', DEFAULT_STRUCTURE_CONFIG), []);
  });

  it('checks directory barrel re-exports for ./types.ts', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-domain-types-'));
    try {
      fs.mkdirSync(path.join(dir, 'src/feature'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/feature/types.ts'), 'export interface F { id: string }\n');
      fs.writeFileSync(path.join(dir, 'src/feature/index.ts'), 'export const a = 1;\n');

      const hits = checkTypeBarrelReExports(dir, new Set(), new Set(), new Set(), {
        ...DEFAULT_STRUCTURE_CONFIG,
        sourceRoots: ['src'],
      });
      assert.equal(hits.length, 1);
      assert.match(hits[0] ?? '', /src\/feature\/index\.ts:1:/);

      fs.writeFileSync(path.join(dir, 'src/feature/index.ts'), "export type { F } from './types.ts';\n");
      const clean = checkTypeBarrelReExports(dir, new Set(), new Set(), new Set(), {
        ...DEFAULT_STRUCTURE_CONFIG,
        sourceRoots: ['src'],
      });
      assert.deepEqual(clean, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
