import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_PLACEMENT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { discoverPlacementPackages, findOwningPlacementPackage, isExemptPlacementPath, runPlacementChecks } from '../placementRunner.ts';

describe('placementRunner', () => {
  it('returns empty when mode is off and discovers packages and exempt paths', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-placement-run-'));
    try {
      const pkgA = path.join(dir, 'packages/core');
      fs.mkdirSync(path.join(pkgA, 'src/types'), { recursive: true });
      fs.writeFileSync(path.join(pkgA, 'package.json'), JSON.stringify({ name: '@acme/core' }));
      const fileA = path.join(pkgA, 'src/types/a.ts');
      fs.writeFileSync(fileA, 'export type Id = string;\n');

      assert.deepEqual(runPlacementChecks(ts, dir, [fileA], DEFAULT_PLACEMENT_CONFIG), { warnings: [], violations: [] });
      const pkgs = discoverPlacementPackages(dir, { ...DEFAULT_PLACEMENT_CONFIG, mode: 'enforce', packages: { '@acme/core': { lifecycle: 'prod-runtime', environment: 'isomorphic-pure' } } });
      assert.equal(pkgs.length, 1);
      assert.equal(pkgs[0]?.depth, 1);
      assert.equal(findOwningPlacementPackage(fileA, pkgs)?.name, '@acme/core');
      assert.equal(isExemptPlacementPath('src/types/a.ts', ['types']), true);
      assert.equal(isExemptPlacementPath('src/core/a.ts', ['types']), false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
