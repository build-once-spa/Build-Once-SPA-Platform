import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_PLACEMENT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkDisconnectedIslands } from '../disconnectedIslandCheck.ts';

describe('checkDisconnectedIslands', () => {
  it('flags disconnected src/<subdir>/ clusters ignoring root index.ts while respecting multiUtilityPackages and exemptSubdirs', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-island-'));
    try {
      const src = path.join(dir, 'packages/app/src');
      for (const sub of [
        'core',
        'bridge',
        'island',
        'shared',
      ]) fs.mkdirSync(path.join(src, sub), { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages/app/package.json'), JSON.stringify({ name: '@acme/app' }));

      const [idx, core, bridge, island, shared] = [
        'index.ts',
        'core/engine.ts',
        'bridge/adapter.ts',
        'island/stray.ts',
        'shared/const.ts',
      ].map((p) => path.join(src, p));
      fs.writeFileSync(idx ?? '', "export * from './core/engine.ts';\nexport * from './island/stray.ts';\n");
      fs.writeFileSync(core ?? '', 'export const run = (): number => 1;\n');
      fs.writeFileSync(bridge ?? '', "import { run } from '../core/engine.ts';\nexport const exec = (): number => run();\n");
      fs.writeFileSync(island ?? '', 'export const orphan = (): number => 2;\n');
      fs.writeFileSync(shared ?? '', 'export const FLAG = true;\n');

      const files = [idx ?? '', core ?? '', bridge ?? '', island ?? '', shared ?? ''];
      const base = {
        ...DEFAULT_PLACEMENT_CONFIG,
        mode: 'enforce' as const,
        exemptSubdirs: ['shared'],
      };
      const res = checkDisconnectedIslands(ts, dir, files, base);
      assert.equal(res.violations.length, 1);
      assert.ok(res.violations[0]?.includes('src/island') && res.violations[0]?.includes('RFC-001-PLACEMENT-COHESION'));
      assert.equal(checkDisconnectedIslands(ts, dir, files, { ...base, multiUtilityPackages: ['@acme/app'] }).violations.length, 0);

      const warned = checkDisconnectedIslands(ts, dir, files, { ...base, mode: 'warn' });
      assert.equal(warned.violations.length, 0);
      assert.equal(warned.warnings.length, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
