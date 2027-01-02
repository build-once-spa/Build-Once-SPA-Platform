import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkProdPurityTsconfigs } from '../prodPurityTsconfigCheck.ts';

describe('prodPurityTsconfigCheck', () => {
  it('inherits exclude from extended base tsconfig and skips noEmit configs', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-tsconfig-purity-'));
    try {
      fs.writeFileSync(
        path.join(dir, 'tsconfig.base.json'),
        JSON.stringify({
          exclude: [
            '**/__tests__/**',
            '**/*.test.*',
            '**/*.spec.*',
            '**/*.stories.*',
          ]
        }),
      );
      fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ extends: './tsconfig.base.json', compilerOptions: { outDir: 'dist' } }));
      fs.writeFileSync(path.join(dir, 'tsconfig.lint.json'), JSON.stringify({ compilerOptions: { noEmit: true } }));

      const hits = checkProdPurityTsconfigs(ts, dir, new Set(['node_modules']));
      assert.deepEqual(hits, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
