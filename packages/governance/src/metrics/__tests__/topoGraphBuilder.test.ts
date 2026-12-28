import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { extractModuleTopoGraphs } from '../topoGraphBuilder.ts';

describe('topoGraphBuilder', () => {
  it('separates runtime vs type-only edges and counts undeclared barrel phantom edges', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-topo-gb-'));
    try {
      const pkgDir = path.join(dir, 'packages', 'demo');
      fs.mkdirSync(path.join(pkgDir, 'src', 'types'), { recursive: true });
      fs.writeFileSync(path.join(pkgDir, 'package.json'), JSON.stringify({
        name: '@o/demo',
        exports: { '.': { import: './dist/index.js' } },
        imports: { '#types/*.ts': { '@openclient/source': './src/types/*.ts' } },
      }));
      fs.writeFileSync(path.join(pkgDir, 'src', 'index.ts'), "export { run } from './runner.ts';\n");
      fs.writeFileSync(path.join(pkgDir, 'src', 'types', 'a.ts'), 'export interface A { id: string }\n');
      fs.writeFileSync(path.join(pkgDir, 'src', 'types', 'b.ts'), 'export interface B { n: number }\n');
      fs.writeFileSync(path.join(pkgDir, 'src', 'types', 'index.ts'), "export type { A } from './a.ts';\nexport type { B } from './b.ts';\n");
      fs.writeFileSync(path.join(pkgDir, 'src', 'runner.ts'), "import type { A } from '#types/index.ts';\nexport function run(x: A): string { return x.id; }\n");

      const res = extractModuleTopoGraphs(ts, dir, 'packages');
      assert.deepEqual(res.undeclaredBarrels, ['packages/demo/src/types/index.ts']);
      assert.equal(res.barrelImportCount, 1);
      assert.equal(res.phantomEdgeCount, 1);
      assert.deepEqual(res.runtimeAdj.get('packages/demo/src/runner.ts'), []);
      assert.deepEqual(res.fullAdj.get('packages/demo/src/runner.ts'), ['packages/demo/src/types/index.ts']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
