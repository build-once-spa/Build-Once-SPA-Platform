import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkMirroredUnitTests } from '../mirroredTestsCheck.ts';

function writeTempRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-mirrored-tests-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }

  return dir;
}

describe('checkMirroredUnitTests', () => {
  it('flags behavioral modules missing __tests__/<name>.test.ts while allowing mirrored modules and deterministic exemptions', () => {
    const tmpDir = writeTempRepo({
      'src/core/index.ts': "export { formatName } from './formatter.ts';\n",
      'src/core/types.ts': 'export interface User { readonly id: string }\n',
      'src/core/types/extra.ts': 'export type Role = "admin" | "viewer";\n',
      'src/core/main.ts': 'export function bootstrap(): void {}\n',
      'src/core/navData.ts': "export const NAV_ITEMS = [{ id: 'home', label: 'Home' }] as const;\n",
      'src/core/cardStyles.ts': 'export const CARD_CSS = ".card { display: block; }";\n',
      'src/core/contracts.ts': 'export interface Contract { ok: boolean }\nexport type Id = string;\n',
      'src/core/formatter.ts': 'export function formatName(name: string): string { return name.trim(); }\n',
      'src/core/__tests__/formatter.test.ts': 'export {};\n',
      'src/core/untestedService.ts': 'export class UntestedService { run(): number { return 1; } }\n',
      'src/core/untestedArrow.ts': 'export const compute = (x: number): number => x + 1;\n',
      'src/core/untestedRuntime.ts': 'const build = (): number => 2;\nexport const RUNTIME_VAL = build();\n',
      'src/core/badStyles.ts': 'export function renderStyle(): string { return ""; }\n',
    });

    try {
      const hits = checkMirroredUnitTests(ts, tmpDir, new Set(['node_modules', 'dist']), {
        sourceRoots: ['src'],
        allowedFiles: new Set(),
        allowedDirs: new Set(),
      });

      assert.equal(hits.length, 4);
      assert.ok(
        hits.includes(
          'src/core/untestedService.ts:1: missing mirrored unit test src/core/__tests__/untestedService.test.ts (RFC-001-GRANULAR-COLOCATED-UNIT-TESTS)',
        ),
      );
      assert.ok(hits.some((h) => h.includes('src/core/untestedArrow.ts:1:') && h.includes('RFC-001-GRANULAR-COLOCATED-UNIT-TESTS')));
      assert.ok(hits.some((h) => h.includes('src/core/untestedRuntime.ts:1:') && h.includes('RFC-001-GRANULAR-COLOCATED-UNIT-TESTS')));
      assert.ok(hits.some((h) => h.includes('src/core/badStyles.ts:1:') && h.includes('RFC-001-GRANULAR-COLOCATED-UNIT-TESTS')));
      assert.equal(hits.some((h) => h.includes('formatter.ts')), false);
      assert.equal(hits.some((h) => h.includes('index.ts')), false);
      assert.equal(hits.some((h) => h.includes('types.ts')), false);
      assert.equal(hits.some((h) => h.includes('main.ts')), false);
      assert.equal(hits.some((h) => h.includes('navData.ts')), false);
      assert.equal(hits.some((h) => h.includes('cardStyles.ts')), false);
      assert.equal(hits.some((h) => h.includes('contracts.ts')), false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('requires a folder-level contract test for exempted static catalogs while exempting pure type files without tests', () => {
    const tmpDir = writeTempRepo({
      'src/contracts/shapes.ts': 'export interface Shape { readonly kind: string }\n',
      'src/data/uncoveredData.ts': "export const ITEMS = [{ id: 'a' }] as const;\n",
      'src/styles/themeStyles.ts': 'export const THEME_CSS = ".btn { color: inherit; }";\n',
      'src/styles/__tests__/styles.test.ts': 'export {};\n',
    });

    try {
      const hits = checkMirroredUnitTests(ts, tmpDir, new Set(['node_modules', 'dist']), {
        sourceRoots: ['src'],
        allowedFiles: new Set(),
        allowedDirs: new Set(),
      });

      assert.deepEqual(hits, [
        'src/data/uncoveredData.ts:1: static catalog/constants module requires a folder-level contract test under src/data/__tests__/*.test.ts (RFC-001-GRANULAR-COLOCATED-UNIT-TESTS)',
      ]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('respects allowedFiles, allowedDirs, and packages/*/src sourceRoots', () => {
    const tmpDir = writeTempRepo({
      'packages/alpha/src/api/client.ts': 'export function fetchItem(): string { return "ok"; }\n',
      'packages/alpha/src/legacy/oldHelper.ts': 'export function old(): number { return 0; }\n',
      'packages/alpha/src/api/allowedHelper.ts': 'export const helper = (): boolean => true;\n',
    });

    try {
      const hits = checkMirroredUnitTests(ts, tmpDir, new Set(['node_modules', 'dist']), {
        sourceRoots: ['packages'],
        allowedFiles: new Set(['packages/alpha/src/api/allowedHelper.ts']),
        allowedDirs: new Set(['packages/alpha/src/legacy']),
      });

      assert.deepEqual(hits, [
        'packages/alpha/src/api/client.ts:1: missing mirrored unit test packages/alpha/src/api/__tests__/client.test.ts (RFC-001-GRANULAR-COLOCATED-UNIT-TESTS)',
      ]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
