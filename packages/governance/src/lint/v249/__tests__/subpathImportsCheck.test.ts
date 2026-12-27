import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkSubpathAbsoluteImports } from '../subpathImportsCheck.ts';

function writeTempRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-subpath-imports-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }

  return dir;
}

describe('checkSubpathAbsoluteImports', () => {
  it('flags deep relative imports, unmapped # imports, and tsconfig paths/baseUrl while passing valid imports', () => {
    const tmpDir = writeTempRepo({
      'package.json': JSON.stringify({
        name: 'subpath-fixture',
        imports: {
          '#state/*': './src/state/*',
        },
      }),
      'tsconfig.json': JSON.stringify({
        compilerOptions: {
          strict: true,
          baseUrl: '.',
          paths: { '@app/*': ['src/*'] },
        },
      }),
      'src/features/auth/login.ts': [
        "import { local } from './local.ts';",
        "import { parent } from '../shared.ts';",
        "import { state } from '#state/index.ts';",
        "import { ext } from '@scope/pkg';",
        "import { deep } from '../../core/deep.ts';",
        "export { missingReExport } from '#missing/x';",
        "export async function load() { return import('../../../root.ts'); }",
        'export const v = [local, parent, state, ext, deep];',
      ].join('\n'),
    });

    const targetFile = path.join(tmpDir, 'src/features/auth/login.ts');

    try {
      const hits = checkSubpathAbsoluteImports(ts, tmpDir, [targetFile]);

      assert.equal(hits.length, 5);
      assert.ok(hits.some((h) => h.includes('src/features/auth/login.ts:5:') && h.includes('../../core/deep.ts') && h.includes('RFC-001-SUBPATH-ABSOLUTE-IMPORTS')));
      assert.ok(hits.some((h) => h.includes('src/features/auth/login.ts:6:') && h.includes('#missing/x') && h.includes('RFC-001-SUBPATH-ABSOLUTE-IMPORTS')));
      assert.ok(hits.some((h) => h.includes('src/features/auth/login.ts:7:') && h.includes('../../../root.ts') && h.includes('RFC-001-SUBPATH-ABSOLUTE-IMPORTS')));
      assert.ok(hits.some((h) => h.includes('tsconfig.json:1:') && h.includes('paths') && h.includes('RFC-001-SUBPATH-ABSOLUTE-IMPORTS')));
      assert.ok(hits.some((h) => h.includes('tsconfig.json:1:') && h.includes('baseUrl') && h.includes('RFC-001-SUBPATH-ABSOLUTE-IMPORTS')));
      assert.equal(hits.some((h) => h.includes('./local.ts')), false);
      assert.equal(hits.some((h) => h.includes('../shared.ts')), false);
      assert.equal(hits.some((h) => h.includes('#state/index.ts')), false);
      assert.equal(hits.some((h) => h.includes('@scope/pkg')), false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('inspects packages/*/tsconfig.json and respects forbidTsConfigPaths: false and allowlists', () => {
    const tmpDir = writeTempRepo({
      'packages/web/package.json': JSON.stringify({
        name: '@scope/web',
        imports: { '#ui/button.ts': './src/ui/button.ts' },
      }),
      'packages/web/tsconfig.json': JSON.stringify({
        compilerOptions: {
          paths: { '#alias/*': ['src/*'] },
        },
      }),
      'packages/web/src/app/page.ts': [
        "import { btn } from '#ui/button.ts';",
        "import { deep } from '../../shared/util.ts';",
        'export const page = [btn, deep];',
      ].join('\n'),
    });

    const pageFile = path.join(tmpDir, 'packages/web/src/app/page.ts');

    try {
      const strictHits = checkSubpathAbsoluteImports(ts, tmpDir, [pageFile]);
      assert.equal(strictHits.length, 2);
      assert.ok(strictHits.some((h) => h.includes('packages/web/src/app/page.ts:2:') && h.includes('RFC-001-SUBPATH-ABSOLUTE-IMPORTS')));
      assert.ok(strictHits.some((h) => h.includes('packages/web/tsconfig.json:1:') && h.includes('RFC-001-SUBPATH-ABSOLUTE-IMPORTS')));

      const relaxedHits = checkSubpathAbsoluteImports(ts, tmpDir, [pageFile], {
        forbidTsConfigPaths: false,
        allowedFiles: new Set(['packages/web/src/app/page.ts']),
      });
      assert.deepEqual(relaxedHits, []);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
