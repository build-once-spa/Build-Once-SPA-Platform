import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computePairedMetricSummary, summarizeAbStudyTrials } from '../abTrialStats.ts';
import { freezeAbControlPack } from '../abWorktreeRunner.ts';
import type { AbStudyArtifact } from '../abStudyContract.ts';

describe('benchmark abTrialStats', () => {
  it('computes paired deltas, t-stat, Wilcoxon signed-rank with ties, and bootstrap CI', () => {
    const t0 = [100, 200, 300, 400, 500];
    const t1 = [80, 180, 300, 350, 460];
    // deltas = [-20, -20, 0, -50, -40]
    const summary = computePairedMetricSummary(t0, t1, { bootstrapSamples: 500, seed: 7 });

    assert.equal(summary.n, 5);
    assert.equal(summary.t0Mean, 300);
    assert.equal(summary.t1Mean, 274);
    assert.equal(summary.meanDelta, -26);
    assert.equal(summary.medianDelta, -20);
    assert.equal(summary.wilcoxonNonZeroN, 4);
    assert.equal(summary.wilcoxonWPlus, 0);
    assert.equal(summary.wilcoxonWMinus, 10);
    assert.equal(summary.wilcoxonSignedRank, 0);
    assert.ok(summary.pairedTStat < -2.5);
    assert.ok(summary.bootstrapCi95[0] <= summary.meanDelta);
    assert.ok(summary.bootstrapCi95[1] >= summary.meanDelta);
    assert.ok(summary.bootstrapCi95[1] < 0);
  });

  it('summarizes full A/B study artifact including first-pass gate pass rates', () => {
    const pack = freezeAbControlPack({
      taskId: 't1',
      prompt: 'Run check',
      taskClass: 'code-and-unit-test',
    });

    const artifact: AbStudyArtifact = {
      schemaVersion: '1.0.0',
      studyId: 'study-stats',
      createdAt: '2027-01-01T00:00:00.000Z',
      repoRoot: '/repo',
      t0Spec: {
        arm: 'T0',
        commitSha: 'aaaaaaa1111111',
        label: 'base',
        modelId: 'm1',
      },
      t1Spec: {
        arm: 'T1',
        commitSha: 'bbbbbbb2222222',
        label: 'cand',
        modelId: 'm1',
      },
      orderingMode: 'interleaved',
      seed: 42,
      trials: [
        {
          pairIndex: 0,
          taskId: 't1',
          order: 'T0-first',
          controlPack: pack,
          t0: {
            durationMs: 1000,
            totalTokens: 5000,
            stepCount: 10,
            firstPassGatePassed: false,
            exitCode: 1,
            worktreePath: '/w/0-t0',
            commitSha: 'aaaaaaa1111111',
          },
          t1: {
            durationMs: 700,
            totalTokens: 3000,
            stepCount: 6,
            firstPassGatePassed: true,
            exitCode: 0,
            worktreePath: '/w/0-t1',
            commitSha: 'bbbbbbb2222222',
          },
        },
        {
          pairIndex: 1,
          taskId: 't2',
          order: 'T1-first',
          controlPack: pack,
          t0: {
            durationMs: 900,
            totalTokens: 4000,
            stepCount: 8,
            firstPassGatePassed: true,
            exitCode: 0,
            worktreePath: '/w/1-t0',
            commitSha: 'aaaaaaa1111111',
          },
          t1: {
            durationMs: 600,
            totalTokens: 2500,
            stepCount: 5,
            firstPassGatePassed: true,
            exitCode: 0,
            worktreePath: '/w/1-t1',
            commitSha: 'bbbbbbb2222222',
          },
        },
      ],
    };

    const stats = summarizeAbStudyTrials(artifact);
    assert.equal(stats.pairCount, 2);
    assert.equal(stats.durationMs.meanDelta, -300);
    assert.equal(stats.totalTokens.meanDelta, -1750);
    assert.equal(stats.stepCount.meanDelta, -3.5);
    assert.equal(stats.firstPassGate.t0PassRate, 0.5);
    assert.equal(stats.firstPassGate.t1PassRate, 1);
    assert.equal(stats.firstPassGate.deltaPassRate, 0.5);
    assert.equal(stats.firstPassGate.t1OnlyPassCount, 1);
    assert.equal(stats.firstPassGate.t0OnlyPassCount, 0);
  });

  it('rejects mismatched pair lengths and handles empty arrays cleanly', () => {
    assert.throws(() => computePairedMetricSummary([1, 2], [1]), /AB_PAIR_LENGTH_MISMATCH/);
    const empty = computePairedMetricSummary([], []);
    assert.equal(empty.n, 0);
    assert.equal(empty.meanDelta, 0);
    assert.deepEqual(empty.bootstrapCi95, [0, 0]);
  });
});
