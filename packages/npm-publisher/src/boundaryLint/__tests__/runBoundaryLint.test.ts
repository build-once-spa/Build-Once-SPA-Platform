import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { BOUNDARY_LINT_SCHEMA_VERSION, runWorkspaceBoundaryLint } from '../runBoundaryLint.ts';

describe('runBoundaryLint', () => {
  it('audits all discovered packages and emits deterministic schema-validated JSON', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-blint-'));
    try {
      const pkg = path.join(dir, 'alpha');
      await fs.mkdir(path.join(pkg, 'dist'), { recursive: true });
      await fs.writeFile(path.join(pkg, 'dist/index.js'), 'export const a = 1;\n');
      await fs.writeFile(path.join(pkg, 'dist/index.d.ts'), 'export declare const a: number;\n');
      await fs.writeFile(path.join(pkg, 'package.json'), JSON.stringify({
        name: '@openclient/alpha',
        version: '1.0.0',
        license: 'MIT',
        files: ['dist', '!dist/**/*.map'],
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }));

      const report = await runWorkspaceBoundaryLint(dir, {
        runner: async () => ({
          ok: true,
          code: 0,
          stderr: '',
          stdout: JSON.stringify([{ unpackedSize: 200, files: [{ path: 'dist/index.js' }, { path: 'package.json' }] }]),
        }),
      });
      assert.equal(report.schemaVersion, BOUNDARY_LINT_SCHEMA_VERSION);
      assert.equal(report.ok, true);
      assert.equal(report.packagesChecked, 1);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
