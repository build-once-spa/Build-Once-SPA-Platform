import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

describe('metricsAndGatesController', () => {
  it('dispatches topo-analyze, layer-classify, arch-gate, ratchet, and changed-type-gate', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-mgc-'));
    try {
      fs.mkdirSync(path.join(dir, 'packages', 'demo', 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages', 'demo', 'package.json'), JSON.stringify({
        name: '@o/demo',
        exports: { '.': { import: './dist/index.js' } },
      }));
      fs.writeFileSync(path.join(dir, 'packages', 'demo', 'src', 'index.ts'), 'export const ok = 1;\n');
      fs.writeFileSync(path.join(dir, 'base.json'), JSON.stringify({
        cycles: [],
        oversizedFiles: [],
        duplicateDeps: [],
        hotfixCount: 0,
        typeSuppressions: [],
      }));
      fs.writeFileSync(path.join(dir, 'cur.json'), JSON.stringify({
        cycles: [],
        oversizedFiles: ['a.ts:1'],
        duplicateDeps: [],
        hotfixCount: 0,
        typeSuppressions: [],
      }));
      fs.writeFileSync(path.join(dir, 'sample.diff'), '+++ b/packages/demo/src/index.ts\n@@ -1,0 +1,1 @@\n+export const x = 1;\n');

      const topo = await dispatchGovernanceCli([
        'topo-analyze',
        '--root',
        dir,
        '--scope',
        'packages',
      ]);
      assert.equal(topo.ok, true);

      const layers = await dispatchGovernanceCli(['layer-classify', '--root', dir]);
      assert.equal(layers.ok, true);

      const arch = await dispatchGovernanceCli(['arch-gate', '--root', dir, '--scope', 'packages']);
      assert.equal(arch.ok, true);

      const ratchetFail = await dispatchGovernanceCli([
        'ratchet',
        '--baseline',
        'base.json',
        '--current',
        'cur.json',
      ], { cwd: dir });
      assert.equal(ratchetFail.ok, false);

      const diffFail = await dispatchGovernanceCli([
        'changed-type-gate',
        '--root',
        dir,
        '--diff-file',
        'sample.diff',
      ], { cwd: dir });
      assert.equal(diffFail.ok, false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
