import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_PLACEMENT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkDependencyGravity } from '../dependencyGravityCheck.ts';

describe('checkDependencyGravity', () => {
  it('identifies 0-dep and strictly lower-wave modules inside downstream multi-dependency packages', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-gravity-'));
    try {
      for (const name of ['core', 'dom', 'app']) fs.mkdirSync(path.join(dir, `packages/${name}/src`), { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages/core/package.json'), JSON.stringify({ name: '@acme/core' }));
      fs.writeFileSync(path.join(dir, 'packages/dom/package.json'), JSON.stringify({ name: '@acme/dom', dependencies: { '@acme/core': '1.0.0' } }));
      fs.writeFileSync(path.join(dir, 'packages/app/package.json'), JSON.stringify({ name: '@acme/app', dependencies: { '@acme/core': '1.0.0', '@acme/dom': '1.0.0' } }));

      const [coreFile, domFile, appPure, appLowWave, appFull] = [
        'core/src/id.ts',
        'dom/src/el.ts',
        'app/src/pure.ts',
        'app/src/coreHelper.ts',
        'app/src/mount.ts',
      ].map((p) => path.join(dir, 'packages', p));
      fs.writeFileSync(coreFile ?? '', 'export const id = (x: string): string => x;\n');
      fs.writeFileSync(domFile ?? '', "import { id } from '@acme/core';\nexport const el = (x: string): string => id(x);\n");
      fs.writeFileSync(appPure ?? '', 'export const trim = (s: string): string => s.trim();\n');
      fs.writeFileSync(appLowWave ?? '', "import { id } from '@acme/core';\nimport { trim } from './pure.ts';\nexport const fmt = (s: string): string => id(trim(s));\n");
      fs.writeFileSync(appFull ?? '', "import { el } from '@acme/dom';\nexport const mount = (s: string): string => el(s);\n");

      const res = checkDependencyGravity(ts, dir, [
        coreFile ?? '',
        domFile ?? '',
        appPure ?? '',
        appLowWave ?? '',
        appFull ?? '',
      ], { ...DEFAULT_PLACEMENT_CONFIG, mode: 'warn' });
      assert.equal(res.violations.length, 0);
      assert.equal(res.warnings.length, 2);
      assert.ok(res.warnings.some((w) => w.includes('pure.ts') && w.includes('0 internal workspace dependencies')));
      assert.ok(res.warnings.some((w) => w.includes('coreHelper.ts') && w.includes('requires wave 2')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
