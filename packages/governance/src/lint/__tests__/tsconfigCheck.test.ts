import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkStrictTsConfig } from '../tsconfigCheck.ts';

function withTempDir(run: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tsconfig-check-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('checkStrictTsConfig (RFC-001-STRICT-TSCONFIG)', () => {
  it('resolves required strict flags inherited through local extends chain', () => {
    withTempDir((dir) => {
      fs.writeFileSync(
        path.join(dir, 'tsconfig.base.json'),
        JSON.stringify({
          compilerOptions: {
            strict: true,
            noUncheckedIndexedAccess: true,
            exactOptionalPropertyTypes: true,
            noImplicitReturns: true,
            noPropertyAccessFromIndexSignature: true,
            verbatimModuleSyntax: true,
          },
        }),
      );
      fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ extends: './tsconfig.base.json' }));

      const hits = checkStrictTsConfig(ts, dir, { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce' });
      assert.deepEqual(hits, []);
    });
  });

  it('falls back to tsconfig.base.json when root tsconfig.json is absent', () => {
    withTempDir((dir) => {
      fs.writeFileSync(path.join(dir, 'tsconfig.base.json'), JSON.stringify({ compilerOptions: { strict: true } }));

      const hits = checkStrictTsConfig(ts, dir, { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce' });
      assert.ok(hits.some((h) => h.startsWith('tsconfig.base.json: missing strict compilerOptions.exactOptionalPropertyTypes')));
    });
  });

  it('rejects strict flag downgrades in tsconfig.test.json, apps/*/tsconfig.json, and packages/*/tsconfig.json', () => {
    withTempDir((dir) => {
      const strictFlags = {
        strict: true,
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: true,
        noImplicitReturns: true,
        noPropertyAccessFromIndexSignature: true,
        verbatimModuleSyntax: true,
      };
      fs.writeFileSync(path.join(dir, 'tsconfig.base.json'), JSON.stringify({ compilerOptions: strictFlags }));
      fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ extends: './tsconfig.base.json' }));
      fs.writeFileSync(
        path.join(dir, 'tsconfig.test.json'),
        JSON.stringify({ extends: './tsconfig.base.json', compilerOptions: { exactOptionalPropertyTypes: false } }),
      );
      fs.mkdirSync(path.join(dir, 'packages/core'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'packages/core/tsconfig.json'),
        JSON.stringify({ extends: '../../tsconfig.base.json', compilerOptions: { strict: false } }),
      );
      fs.mkdirSync(path.join(dir, 'apps/web'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'apps/web/tsconfig.json'),
        JSON.stringify({ extends: '../../tsconfig.base.json', compilerOptions: { noUncheckedIndexedAccess: false } }),
      );

      const hits = checkStrictTsConfig(ts, dir, { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce' });
      assert.ok(hits.some((h) => h.includes('tsconfig.test.json: strict compilerOptions.exactOptionalPropertyTypes cannot be downgraded to false')));
      assert.ok(hits.some((h) => h.includes('packages/core/tsconfig.json: strict compilerOptions.strict cannot be downgraded to false')));
      assert.ok(hits.some((h) => h.includes('apps/web/tsconfig.json: strict compilerOptions.noUncheckedIndexedAccess cannot be downgraded to false')));
    });
  });

  it('rejects standalone tsconfig.test.json with strict: false or exactOptionalPropertyTypes: false', () => {
    withTempDir((dir) => {
      fs.writeFileSync(
        path.join(dir, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: {
            strict: true,
            noUncheckedIndexedAccess: true,
            exactOptionalPropertyTypes: true,
            noImplicitReturns: true,
            noPropertyAccessFromIndexSignature: true,
            verbatimModuleSyntax: true,
          },
        }),
      );
      fs.writeFileSync(
        path.join(dir, 'tsconfig.test.json'),
        JSON.stringify({ compilerOptions: { strict: false, exactOptionalPropertyTypes: false } }),
      );

      const hits = checkStrictTsConfig(ts, dir, { ...DEFAULT_STRUCTURE_CONFIG, mode: 'enforce' });
      assert.ok(hits.some((h) => h.includes('tsconfig.test.json: strict compilerOptions.strict cannot be downgraded to false')));
      assert.ok(hits.some((h) => h.includes('tsconfig.test.json: strict compilerOptions.exactOptionalPropertyTypes cannot be downgraded to false')));
    });
  });
});
