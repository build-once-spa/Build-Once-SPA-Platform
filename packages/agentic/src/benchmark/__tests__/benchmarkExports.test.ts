import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  computePairedMetricSummary,
  freezeAbControlPack,
  runAbWorktreeStudy,
  summarizeAbStudyTrials,
} from '../../index.ts';

describe('benchmark public exports', () => {
  it('re-exports A/B study helpers from package root index', () => {
    assert.equal(typeof freezeAbControlPack, 'function');
    assert.equal(typeof runAbWorktreeStudy, 'function');
    assert.equal(typeof computePairedMetricSummary, 'function');
    assert.equal(typeof summarizeAbStudyTrials, 'function');
  });

  it('resolves ./benchmark/* subpath exports from package.json', async () => {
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

    const runnerMod = await import('@build-once-spa/agentic/benchmark/abWorktreeRunner');
    const statsMod = await import('@build-once-spa/agentic/benchmark/abTrialStats');
    assert.equal(runnerMod.freezeAbControlPack, freezeAbControlPack);
    assert.equal(runnerMod.runAbWorktreeStudy, runAbWorktreeStudy);
    assert.equal(statsMod.computePairedMetricSummary, computePairedMetricSummary);
    assert.equal(statsMod.summarizeAbStudyTrials, summarizeAbStudyTrials);
  });
});
