import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  computePairedMetricSummary,
  summarizeAbStudyTrials,
} from '@build-once-spa/agentic/benchmark/abTrialStats';
import {
  freezeAbControlPack,
  runAbWorktreeStudy,
} from '@build-once-spa/agentic/benchmark/abWorktreeRunner';

describe('benchmark public exports', () => {
  it('re-exports A/B study helpers from ./benchmark/* subpaths and root', async () => {
    assert.equal(typeof freezeAbControlPack, 'function');
    assert.equal(typeof runAbWorktreeStudy, 'function');
    assert.equal(typeof computePairedMetricSummary, 'function');
    assert.equal(typeof summarizeAbStudyTrials, 'function');

    const rootPkgName = '@build-once-spa/agentic';
    const rootMod = (await import(rootPkgName)) as Record<string, unknown>;
    assert.equal(rootMod['freezeAbControlPack'], freezeAbControlPack);
    assert.equal(rootMod['runAbWorktreeStudy'], runAbWorktreeStudy);
    assert.equal(rootMod['computePairedMetricSummary'], computePairedMetricSummary);
    assert.equal(rootMod['summarizeAbStudyTrials'], summarizeAbStudyTrials);
  });

  it('declares ./benchmark/* subpath exports in package.json', () => {
    const pkgJsonPath = path.resolve(import.meta.dirname, '../../../package.json');
    const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8')) as {
      exports: Record<string, Record<string, string>>;
    };

    for (const subpath of [
      './benchmark/abStudyContract',
      './benchmark/abWorktreeRunner',
      './benchmark/abTrialStats',
    ]) {
      assert.ok(pkgJson.exports[subpath], `Missing ${subpath} in package.json exports`);
    }
  });
});
