import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkRepoStructure, countExportedClasses } from '../structureCheck.ts';

describe('structureCheck', () => {
  it('counts exported classes and checks LOC ceilings, barrels, sibling shims, and top-level unit tests', () => {
    const sf = ts.createSourceFile('m.ts', 'export class A {} export class B {} class C {}', ts.ScriptTarget.Latest, true);
    assert.equal(countExportedClasses(ts, sf), 2);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-structure-'));
    try {
      fs.mkdirSync(path.join(dir, 'src/feat/sub'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/feat/sub.ts'), 'export {};\n');
      fs.writeFileSync(path.join(dir, 'src/feat/sub/mod.ts'), 'export {};\n');
      fs.writeFileSync(path.join(dir, 'tests/unit.test.ts'), 'export {};\n');

      const hits = checkRepoStructure(
        ts,
        dir,
        [{
          relPath: 'src/feat/big.ts',
          isTest: false,
          loc: 300,
          exportedClasses: 2,
        }],
        new Set(),
        {
          ...DEFAULT_STRUCTURE_CONFIG,
          mode: 'enforce',
          sourceRoots: ['src'],
          strictTsConfig: false,
          runtimeVersionFloor: false,
          workflowStageDag: false,
          directoryLandingReadmes: { ...DEFAULT_STRUCTURE_CONFIG.directoryLandingReadmes, enabled: false },
        },
      );

      assert.ok(hits.some((h) => h.includes('RFC-001-MODULARITY-CEILING')));
      assert.ok(hits.some((h) => h.includes('RFC-001-ONE-CLASS-PER-FILE')));
      assert.ok(hits.some((h) => h.includes('RFC-001-BARREL-EXPORTS')));
      assert.ok(hits.some((h) => h.includes('RFC-001-NO-SIBLING-SHIMS')));
      assert.ok(hits.some((h) => h.includes('RFC-001-COLOCATED-UNIT-TESTS')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
