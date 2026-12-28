import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { buildWorkspacePackageMap, collectPackageEntrypoints, resolveImportSpecifier } from '../specifierResolver.ts';

function writeTmp(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-spec-res-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('specifierResolver', () => {
  it('resolves relative, # subpath imports, and workspace @scope/pkg exports to source .ts files', () => {
    const tmp = writeTmp({
      'package.json': JSON.stringify({ name: 'root-monorepo' }),
      'packages/core/package.json': JSON.stringify({
        name: '@demo/core',
        main: './dist/index.js',
        imports: { '#internal/*.ts': './src/*.ts' },
        exports: {
          '.': { '@openclient/source': './src/index.ts', import: './dist/index.js' },
          './helpers': { import: './dist/helpers.js' },
        },
      }),
      'packages/core/src/index.ts': 'export * from "./helpers.ts";\n',
      'packages/core/src/helpers.ts': 'export const help = 1;\n',
      'packages/app/package.json': JSON.stringify({ name: '@demo/app' }),
      'packages/app/src/main.ts': 'export const app = 1;\n',
    });

    try {
      const pkgs = buildWorkspacePackageMap(tmp);
      const entries = collectPackageEntrypoints(pkgs);
      assert.ok(entries.has(path.join(tmp, 'packages/core/src/index.ts')));
      assert.ok(entries.has(path.join(tmp, 'packages/core/src/helpers.ts')));

      const appMain = path.join(tmp, 'packages/app/src/main.ts');
      const coreIndex = path.join(tmp, 'packages/core/src/index.ts');
      assert.equal(resolveImportSpecifier('@demo/core', appMain, tmp, pkgs), coreIndex);
      assert.equal(resolveImportSpecifier('@demo/core/helpers', appMain, tmp, pkgs), path.join(tmp, 'packages/core/src/helpers.ts'));
      assert.equal(resolveImportSpecifier('#internal/helpers.ts', coreIndex, tmp, pkgs), path.join(tmp, 'packages/core/src/helpers.ts'));
      assert.equal(resolveImportSpecifier('./helpers.ts', coreIndex, tmp, pkgs), path.join(tmp, 'packages/core/src/helpers.ts'));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
