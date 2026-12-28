import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/structureDefaults.ts';
import { runV253StructureChecks } from '../v253Checks.ts';

describe('v253Checks', () => {
  it('runs enabled v2.53 package boundary, clean tarball, and unnecessary JS checks', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v253-all-'));
    try {
      const pkg = path.join(dir, 'packages', 'x');
      fs.mkdirSync(path.join(pkg, 'src'), { recursive: true });
      fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({
        name: '@o/x',
        files: [
          'dist',
          '!dist/**/__tests__/**',
          '!dist/**/__fixtures__/**',
          '!dist/**/*.test.*',
          '!dist/**/*.spec.*',
          '!dist/**/*.tsbuildinfo',
          '!dist/**/*.map',
        ],
        exports: { '.': { import: './dist/index.js' } },
      }));
      fs.writeFileSync(path.join(pkg, 'tsconfig.json'), JSON.stringify({ exclude: ['src/**/__tests__', 'src/**/__fixtures__'] }));
      fs.writeFileSync(path.join(pkg, 'src', 'index.ts'), 'export const x = 1;\n');

      const hits = runV253StructureChecks(ts, dir, new Set(), new Set(), {
        ...DEFAULT_STRUCTURE_CONFIG,
        explicitPackageBoundaries: true,
        cleanNpmTarball: true,
        noUnnecessaryJsFiles: true,
      });
      assert.deepEqual(hits, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
