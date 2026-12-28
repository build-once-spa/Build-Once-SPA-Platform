import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import {
  checkInternalBarrelImportsInFile,
  checkUndeclaredBarrelFile,
  type OwningPackageExports,
} from '../undeclaredBarrelCheck.ts';

describe('undeclaredBarrelCheck', () => {
  it('flags undeclared index.ts barrels and internal/alias barrel imports while allowing declared package exports', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ub-'));
    try {
      const pkg = path.join(dir, 'packages', 'demo');
      fs.mkdirSync(path.join(pkg, 'src', 'types'), { recursive: true });
      fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({
        name: '@o/demo',
        exports: { '.': { '@openclient/source': './src/index.ts', import: './dist/index.js' } },
        imports: { '#types/*.ts': { '@openclient/source': './src/types/*.ts' } },
      }));
      const rootBarrel = path.join(pkg, 'src', 'index.ts');
      const internalBarrel = path.join(pkg, 'src', 'types', 'index.ts');
      const leaf = path.join(pkg, 'src', 'types', 'leaf.ts');
      const consumer = path.join(pkg, 'src', 'consumer.ts');

      fs.writeFileSync(rootBarrel, "export { x } from './consumer.ts';\n");
      fs.writeFileSync(internalBarrel, "export type { L } from './leaf.ts';\n");
      fs.writeFileSync(leaf, 'export interface L { ok: boolean }\n');
      fs.writeFileSync(consumer, [
        "import type { L } from './types/index.ts';",
        "import type { L as L2 } from '#types/index.ts';",
        'export const x: L & L2 = { ok: true };',
      ].join('\n'));

      const cache = new Map<string, OwningPackageExports | null>();
      assert.deepEqual(checkUndeclaredBarrelFile(rootBarrel, 'packages/demo/src/index.ts', dir, cache), []);
      const undeclaredHits = checkUndeclaredBarrelFile(internalBarrel, 'packages/demo/src/types/index.ts', dir, cache);
      assert.equal(undeclaredHits.length, 1);
      assert.match(undeclaredHits[0] ?? '', /no-undeclared-barrel-file/);
      assert.match(undeclaredHits[0] ?? '', /RFC-001-NO-INTERNAL-BARRELS/);

      const sf = ts.createSourceFile(consumer, fs.readFileSync(consumer, 'utf8'), ts.ScriptTarget.Latest, true);
      const importHits = checkInternalBarrelImportsInFile(ts, sf, 'packages/demo/src/consumer.ts', consumer, dir, cache);
      assert.equal(importHits.length, 2);
      assert.match(importHits[0] ?? '', /no-internal-barrel-import/);
      assert.match(importHits[1] ?? '', /no-alias-barrel-import/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
