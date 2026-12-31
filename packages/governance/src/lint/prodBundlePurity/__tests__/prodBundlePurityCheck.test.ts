import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkProdBundlePurity } from '../prodBundlePurityCheck.ts';

const withTempDir = (run: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-purity-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

const writeFile = (root: string, rel: string, content: string): void => {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
};

describe('checkProdBundlePurity', () => {
  it('flags forbidden test, mock, story, and mock-package imports in production source', () => {
    withTempDir((dir) => {
      writeFile(
        dir,
        'src/app.ts',
        [
          "import { setupWorker } from 'msw/browser';",
          "import { faker } from '@faker-js/faker';",
          "import { helper } from './__tests__/helper.ts';",
          "import { fixture } from './__mocks__/data.ts';",
          "import { story } from './Button.stories.ts';",
          "import { mockAuth } from './auth-mock.ts';",
          "import type { TestOnly } from 'vitest';",
          'export const boot = () => [setupWorker, faker, helper, fixture, story, mockAuth];',
        ].join('\n'),
      );
      writeFile(
        dir,
        'tsconfig.json',
        JSON.stringify({
          compilerOptions: { outDir: 'dist' },
          exclude: ['**/__tests__/**', '**/*.test.*', '**/*.spec.*', '**/*.stories.*'],
        }),
      );

      const res = checkProdBundlePurity(ts, dir, {
        mode: 'enforce',
        allowMockImports: [],
        forbiddenPackages: [],
      });

      assert.equal(res.violations.length, 6);
      assert.ok(res.violations.some((v) => v.includes('"msw"')));
      assert.ok(res.violations.some((v) => v.includes('"@faker-js/faker"')));
      assert.ok(res.violations.some((v) => v.includes('__tests__')));
      assert.ok(res.violations.some((v) => v.includes('__mocks__')));
      assert.ok(res.violations.some((v) => v.includes('Button.stories.ts')));
      assert.ok(res.violations.some((v) => v.includes('auth-mock.ts')));
    });
  });

  it('allows mock imports for explicitly allowlisted demo/workbench paths', () => {
    withTempDir((dir) => {
      writeFile(dir, 'apps/workbench/src/demo.ts', "import { setupWorker } from 'msw';\nexport { setupWorker };\n");
      writeFile(
        dir,
        'tsconfig.json',
        JSON.stringify({
          compilerOptions: { outDir: 'dist' },
          exclude: ['**/__tests__/**', '**/*.test.*', '**/*.spec.*', '**/*.stories.*'],
        }),
      );

      const res = checkProdBundlePurity(ts, dir, {
        mode: 'enforce',
        allowMockImports: ['apps/workbench/**'],
        forbiddenPackages: [],
      });

      assert.deepEqual(res.violations, []);
    });
  });

  it('audits emitting tsconfig*.json for missing exclusions while skipping noEmit and test tsconfigs', () => {
    withTempDir((dir) => {
      writeFile(dir, 'tsconfig.json', JSON.stringify({ compilerOptions: { outDir: 'dist' }, exclude: ['**/__tests__/**'] }));
      writeFile(dir, 'tsconfig.check.json', JSON.stringify({ compilerOptions: { noEmit: true } }));
      writeFile(dir, 'tsconfig.test.json', JSON.stringify({ compilerOptions: { outDir: 'dist-test' } }));

      const res = checkProdBundlePurity(ts, dir, {
        mode: 'enforce',
        allowMockImports: [],
        forbiddenPackages: [],
      });

      assert.equal(res.violations.length, 1);
      assert.match(res.violations[0] ?? '', /tsconfig\.json: emitting tsconfig is missing test\/mock exclusions/);
    });
  });
});
