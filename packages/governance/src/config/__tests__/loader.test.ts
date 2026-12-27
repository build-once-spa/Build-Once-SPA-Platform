import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { CONFIG_FILE_CANDIDATES, defineGovernanceConfig, loadGovernanceConfig } from '../loader.ts';

function withTempDir(run: (dir: string) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cfg-loader-'));
  return run(dir).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
}

describe('loadGovernanceConfig', () => {
  it('loads default config when no config file exists and supports defineGovernanceConfig', async () => {
    assert.ok(CONFIG_FILE_CANDIDATES.includes('build-once-spa.config.json'));
    const raw = defineGovernanceConfig({ presets: ['rfc-001'] });
    assert.deepEqual(raw.presets, ['rfc-001']);

    await withTempDir(async (dir) => {
      const loaded = await loadGovernanceConfig(dir);
      assert.equal(loaded.sourceKind, 'default');
      assert.equal(loaded.sourcePath, null);
    });
  });

  it('loads JSON, package.json#buildOnceSpa, extends chains, and rejects circular extends', async () => {
    await withTempDir(async (dir) => {
      fs.writeFileSync(path.join(dir, 'base.json'), JSON.stringify({ rfcScore: { failUnder: 90 } }));
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({ extends: './base.json', rfcScore: { warnUnder: 97 } }));

      const loadedJson = await loadGovernanceConfig(dir);
      assert.equal(loadedJson.sourceKind, 'json');
      assert.equal(loadedJson.config.rfcScore.failUnder, 90);
      assert.equal(loadedJson.config.rfcScore.warnUnder, 97);

      fs.rmSync(path.join(dir, 'build-once-spa.config.json'));
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'pkg', buildOnceSpa: { rfcScore: { warnUnder: 99 } } }));
      const loadedPkg = await loadGovernanceConfig(dir);
      assert.equal(loadedPkg.sourceKind, 'package-json');
      assert.equal(loadedPkg.config.rfcScore.warnUnder, 99);

      fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify({ extends: './b.json' }));
      fs.writeFileSync(path.join(dir, 'b.json'), JSON.stringify({ extends: './a.json' }));
      await assert.rejects(() => loadGovernanceConfig(dir, './a.json'), /Circular governance config extends/);
    });
  });
});
