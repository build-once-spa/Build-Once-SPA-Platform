import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { detectExternalRepoProfile, renderPortableGovernanceConfig, runInitQuickstart } from '../initQuickstart.ts';

const tempDirs: string[] = [];

const makeDir = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-init-unit-'));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('initQuickstart', () => {
  it('detects single-package repo without org assumptions and renders portable config', () => {
    const dir = makeDir();
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'demo-lib' }));
    fs.mkdirSync(path.join(dir, 'src'));

    const profile = detectExternalRepoProfile(dir);
    assert.equal(profile.packageName, 'demo-lib');
    assert.equal(profile.packagesDir, null);
    assert.deepEqual(profile.sourceRoots, ['src']);

    const rendered = renderPortableGovernanceConfig(profile);
    assert.match(rendered, /dependencyDepth: \{ mode: 'off' \}/);
  });

  it('supports dry-run and --force overwrite', () => {
    const dir = makeDir();
    const dry = runInitQuickstart({ rootDir: dir, dryRun: true });
    assert.equal(dry.created, false);
    assert.equal(fs.existsSync(dry.configPath), false);

    const created = runInitQuickstart({ rootDir: dir });
    assert.equal(created.created, true);

    const forced = runInitQuickstart({ rootDir: dir, force: true });
    assert.equal(forced.created, true);
    assert.equal(forced.skipped, false);
  });
});
