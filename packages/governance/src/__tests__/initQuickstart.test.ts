import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { evaluateChangedLinesTypeGate } from '../gates/changedLinesTypeGate.ts';
import { detectExternalRepoProfile, renderPortableGovernanceConfig, runInitQuickstart } from '../initQuickstart.ts';
import { evaluateInvariantRatchet } from '../metrics/ratchet.ts';
import { captureRatchetSnapshot, RATCHET_BASELINE_REL_PATH } from '../metrics/ratchetSnapshot.ts';
import ts from 'typescript';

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

  it('initializes brownfield preset with baseline ratchet snapshot and non-destructive dry-run/skip', () => {
    const dir = makeDir();
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'legacy-app' }));
    fs.mkdirSync(path.join(dir, 'src', 'utils'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'docs', 'notes.md'), '# Legacy notes\n');
    fs.writeFileSync(path.join(dir, 'src', 'utils', 'helpers.ts'), 'export const coerce = (x: any): any => x;\n');
    const bigBody = Array.from({ length: 260 }, (_, i) => `export const k${i} = ${i};`).join('\n');
    fs.writeFileSync(path.join(dir, 'src', 'legacyBig.ts'), bigBody);

    const dry = runInitQuickstart({ rootDir: dir, brownfield: true, dryRun: true });
    assert.equal(dry.brownfield, true);
    assert.equal(dry.created, false);
    assert.equal(fs.existsSync(dry.configPath), false);
    assert.equal(fs.existsSync(path.join(dir, RATCHET_BASELINE_REL_PATH)), false);
    assert.ok(dry.ratchetSnapshot);
    assert.deepEqual(dry.ratchetSnapshot.oversizedFiles, ['src/legacyBig.ts:1']);
    assert.deepEqual(dry.ratchetSnapshot.typeSuppressions, ['src/utils/helpers.ts:1']);

    const created = runInitQuickstart({ rootDir: dir, brownfield: true });
    assert.equal(created.created, true);
    assert.equal(created.skipped, false);
    assert.match(created.configSource, /presets: \['rfc-001', 'brownfield'\]/);
    assert.match(created.configSource, /genericBuckets: false/);
    assert.match(created.configSource, /directoryLandingReadmes: \{ enabled: false, mode: 'off' \}/);
    assert.match(created.configSource, /spaSrcTopology: \{ mode: 'off' \}/);

    const snapPath = path.join(dir, RATCHET_BASELINE_REL_PATH);
    assert.equal(fs.existsSync(snapPath), true);
    const current = captureRatchetSnapshot(ts, { rootDir: dir, targetSubdir: '.' });
    assert.equal(evaluateInvariantRatchet({ scope: 'repo', baseline: current, current }).ok, true);

    const skipped = runInitQuickstart({ rootDir: dir, brownfield: true });
    assert.equal(skipped.skipped, true);
    assert.equal(skipped.created, false);

    const gateReport = evaluateChangedLinesTypeGate({
      diffText: '+++ b/src/newFeature.ts\n@@ -0,0 +1,1 @@\n+export const bad = (v: any) => v;\n',
    });
    assert.equal(gateReport.ok, false);
  });
});
