import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_GRANULAR_IMPORTS_CONFIG } from '#config/defaults/encapsulationDefaults.ts';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { runRfcLint } from '#lint/rfcLint.ts';
import { runGranularImportsChecks } from '../granularImportsRunner.ts';

function writeFiles(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-granular-runner-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('runGranularImportsChecks', () => {
  it('aggregates all 4 granular import rules, honors mode/allowlist, and integrates into runRfcLint', async () => {
    const dir = writeFiles({
      'package.json': JSON.stringify({ name: 'root', private: true }),
      'packages/contracts/package.json': JSON.stringify({
        name: '@scope/contracts',
        exports: {
          '.': { import: './src/index.ts' },
          './env': { import: './src/env/index.ts' },
        },
      }),
      'packages/contracts/src/index.ts': "export * from './env/index.ts';\n",
      'packages/contracts/src/env/index.ts': "export type EnvTier = 'dev';\n",
      'src/feature/index.ts': "export * from './consumer.ts';\n",
      'src/feature/consumer.ts': [
        "import { EnvTier } from '@scope/contracts';",
        "import * as extNs from '@ext/ns';",
        "import { selfVal } from './index.ts';",
        "export * from '@ext/barrel';",
        'export const val: EnvTier = "dev";',
        'export const refs = [extNs, selfVal];',
      ].join('\n'),
    });

    try {
      const files = [
        path.join(dir, 'packages/contracts/src/index.ts'),
        path.join(dir, 'packages/contracts/src/env/index.ts'),
        path.join(dir, 'src/feature/index.ts'),
        path.join(dir, 'src/feature/consumer.ts'),
      ];

      const offRes = runGranularImportsChecks(ts, dir, files, DEFAULT_GRANULAR_IMPORTS_CONFIG);
      assert.deepEqual(offRes, { warnings: [], violations: [] });

      const warnRes = runGranularImportsChecks(ts, dir, files, {
        ...DEFAULT_GRANULAR_IMPORTS_CONFIG,
        mode: 'warn',
        newFiles: ['src/feature/consumer.ts'],
      });
      assert.equal(warnRes.violations.length, 0);
      assert.ok(warnRes.warnings.some((w) => w.includes('prefer-subpath-import')));
      assert.ok(warnRes.warnings.some((w) => w.includes('no-namespace-import')));
      assert.ok(warnRes.warnings.some((w) => w.includes('no-wildcard-reexport')));
      assert.ok(warnRes.warnings.some((w) => w.includes('strict-type-only-imports')));
      assert.ok(warnRes.warnings.some((w) => w.includes('no-self-barrel-import')));

      const allowedRes = runGranularImportsChecks(ts, dir, files, {
        ...DEFAULT_GRANULAR_IMPORTS_CONFIG,
        mode: 'error',
        newFiles: ['src/feature/consumer.ts'],
        allowlist: ['src/feature/consumer.ts'],
      });
      assert.deepEqual(allowedRes, { warnings: [], violations: [] });

      const lintRes = await runRfcLint({
        rootDir: dir,
        structure: {
          ...DEFAULT_STRUCTURE_CONFIG,
          granularImports: {
            ...DEFAULT_GRANULAR_IMPORTS_CONFIG,
            mode: 'error',
            newFiles: ['src/feature/consumer.ts'],
          },
        },
      });
      assert.equal(lintRes.ok, false);
      assert.ok(lintRes.violations.some((v) => v.includes('RFC-001-GRANULAR-SUBPATH-IMPORTS')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('enforces checkNoLocalWildcardReexport across ./, ../, and # specifiers unless opted out', () => {
    const dir = writeFiles({
      'package.json': JSON.stringify({ name: 'root', private: true }),
      'src/shared.ts': 'export const sharedVal = 1;\nexport type SharedType = string;\n',
      'src/feature/a.ts': 'export const a = 1;\n',
      'src/feature/barrel.ts': [
        "export * from './a.ts';",
        "export type * from '../shared.ts';",
        "export * from '#src/shared.ts';",
      ].join('\n'),
    });

    try {
      const files = [
        path.join(dir, 'src/shared.ts'),
        path.join(dir, 'src/feature/a.ts'),
        path.join(dir, 'src/feature/barrel.ts'),
      ];

      const enforced = runGranularImportsChecks(ts, dir, files, {
        ...DEFAULT_GRANULAR_IMPORTS_CONFIG,
        mode: 'error',
        scope: 'all',
      });
      assert.equal(enforced.violations.length, 3);
      assert.ok(enforced.violations.every((v) => v.includes('no-wildcard-reexport') && v.includes('local wildcard re-export')));

      const optedOut = runGranularImportsChecks(ts, dir, files, {
        ...DEFAULT_GRANULAR_IMPORTS_CONFIG,
        mode: 'error',
        scope: 'all',
        checkNoLocalWildcardReexport: false,
      });
      assert.deepEqual(optedOut, { warnings: [], violations: [] });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
