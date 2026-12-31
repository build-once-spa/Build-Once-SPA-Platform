import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkWorkspaceSourceConditions } from '../workspaceTsconfigCheck.ts';

function withTempDir(run: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-tsconfig-check-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const ENFORCE_POLICY = { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce' as const };

describe('checkWorkspaceSourceConditions (RFC-001-STRICT-TSCONFIG)', () => {
  it('returns no hits for non-workspace repos without custom source conditions', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'packages/app'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'packages/app/package.json'),
        JSON.stringify({ name: 'app', exports: { '.': { import: './dist/index.js', types: './dist/index.d.ts' } } }),
      );
      fs.mkdirSync(path.join(dir, 'apps/web/src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'apps/web/src/main.ts'), 'export const x = 1;\n');

      assert.deepEqual(checkWorkspaceSourceConditions(ts, dir, ENFORCE_POLICY), []);
    });
  });

  it('passes when tsconfig.test.json and apps/*/tsconfig.json inherit customConditions via extends', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'packages/core'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'packages/core/package.json'),
        JSON.stringify({
          name: '@acme/core',
          exports: { '.': { '@openclient/source': './src/index.ts', import: './dist/index.js' } },
        }),
      );
      fs.writeFileSync(
        path.join(dir, 'tsconfig.base.json'),
        JSON.stringify({ compilerOptions: { customConditions: ['@openclient/source'] } }),
      );
      fs.writeFileSync(path.join(dir, 'tsconfig.test.json'), JSON.stringify({ extends: './tsconfig.base.json' }));
      fs.mkdirSync(path.join(dir, 'apps/web/src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'apps/web/src/main.ts'), 'export const x = 1;\n');
      fs.writeFileSync(path.join(dir, 'apps/web/tsconfig.json'), JSON.stringify({ extends: '../../tsconfig.base.json' }));

      assert.deepEqual(checkWorkspaceSourceConditions(ts, dir, ENFORCE_POLICY), []);
    });
  });

  it('reports missing customConditions in tsconfig.test.json and apps/*/tsconfig.json and missing app tsconfig.json', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'packages/core'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'packages/core/package.json'),
        JSON.stringify({
          name: '@acme/core',
          exports: { '.': { '@build-once-spa/source': './src/index.ts', import: './dist/index.js' } },
        }),
      );
      fs.writeFileSync(path.join(dir, 'tsconfig.base.json'), JSON.stringify({ compilerOptions: { strict: true } }));
      fs.writeFileSync(path.join(dir, 'tsconfig.test.json'), JSON.stringify({ extends: './tsconfig.base.json' }));
      fs.mkdirSync(path.join(dir, 'apps/web/src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'apps/web/src/main.ts'), 'export const x = 1;\n');
      fs.writeFileSync(path.join(dir, 'apps/web/tsconfig.json'), JSON.stringify({ extends: '../../tsconfig.base.json' }));
      fs.mkdirSync(path.join(dir, 'apps/admin/src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'apps/admin/src/index.ts'), 'export const y = 2;\n');

      const hits = checkWorkspaceSourceConditions(ts, dir, ENFORCE_POLICY);
      assert.equal(hits.length, 3);
      assert.ok(hits.some((h) => h.includes('tsconfig.test.json: missing compilerOptions.customConditions entry "@build-once-spa/source"')));
      assert.ok(hits.some((h) => h.includes('apps/web/tsconfig.json: missing compilerOptions.customConditions entry "@build-once-spa/source"')));
      assert.ok(hits.some((h) => h.includes('apps/admin: missing local tsconfig.json for IDE discoverability')));
    });
  });

  it('respects strictTsConfig: false gate', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'packages/core'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'packages/core/package.json'),
        JSON.stringify({ exports: { '.': { '@openclient/source': './src/index.ts' } } }),
      );
      fs.writeFileSync(path.join(dir, 'tsconfig.test.json'), JSON.stringify({ compilerOptions: {} }));

      assert.deepEqual(checkWorkspaceSourceConditions(ts, dir, { ...ENFORCE_POLICY, strictTsConfig: false }), []);
    });
  });
});
