import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diffRepoMetrics } from '../repoMetricsDiff.ts';
import type { RepoMetricsCaptureReport, RepoMetricsSnapshot } from '../repoMetricsModel.ts';

const makeSnap = (repoName: string, rawBytes: number, arrowPct: number, cmdMs: number): RepoMetricsSnapshot => ({
  repoName,
  rootDir: `/tmp/${repoName}`,
  topology: {
    workspacePackageCount: 2,
    maxWaveDepth: 2,
    avgWaveDepth: 1.5,
    dependencyEdges: 1,
    cycleCount: 0,
    workspaceCycleCount: 0,
    moduleCycleCount: 0,
    internalBarrelCount: 0,
    placement: {
      total: 0,
      lifecycle: 0,
      islands: 0,
      gravity: 0,
    },
  },
  encapsulation: {
    filesScanned: 10,
    maxExportsPerFile: 4,
    meanExportsPerFile: 2,
    maxUpwardRelativeImportDepth: 1,
    nonArrowFunctionCount: 0,
    arrowFunctionCount: 5,
    arrowFirstPct: arrowPct,
  },
  bundleSpace: {
    distDirs: [],
    totalRawBytes: rawBytes,
    totalGzipBytes: Math.round(rawBytes / 2),
    totalDistFiles: 2,
    tarballs: [],
    totalTarballBytes: 0,
    totalTarballEntries: 0,
  },
  packageMetadata: {
    manifestsScanned: 1,
    passedChecks: 6,
    totalChecks: 8,
    completenessRatio: 0.75,
    fieldHits: {
      typeModule: 1,
      sideEffects: 1,
      packageJsonExport: 0,
      engines: 1,
      packageManager: 0,
      repository: 1,
      homepage: 1,
      bugs: 1,
    },
  },
  commands: [{
    command: 'npm test',
    ok: true,
    exitCode: 0,
    durationMs: cmdMs,
  }],
});

describe('repoMetricsDiff', () => {
  it('computes matched, added, and removed deltas accurately', () => {
    const before: RepoMetricsCaptureReport = {
      schemaVersion: '1.0',
      capturedAt: '2026-01-01T00:00:00.000Z',
      repos: [makeSnap('alpha', 1000, 80, 500), makeSnap('legacy', 200, 50, 100)],
    };
    const after: RepoMetricsCaptureReport = {
      schemaVersion: '1.1',
      capturedAt: '2026-01-02T00:00:00.000Z',
      toolVersion: '0.39.0',
      captureCommand: 'metrics capture',
      repos: [
        { ...makeSnap('alpha', 800, 100, 400), repoCommitSha: 'abc1234' },
        { ...makeSnap('beta', 300, 100, 200), repoCommitSha: null },
      ],
    };

    const diff = diffRepoMetrics(before, after, () => new Date('2026-01-02T01:00:00.000Z'));
    assert.equal(diff.schemaVersion, '1.1');
    assert.equal(diff.comparedAt, '2026-01-02T01:00:00.000Z');
    assert.equal(diff.entries.length, 3);

    const alpha = diff.entries.find((e) => e.repoKey === 'alpha');
    assert.equal(alpha?.status, 'matched');
    assert.equal(alpha?.metrics['bundleSpace.totalRawBytes']?.delta, -200);
    assert.equal(alpha?.metrics['bundleSpace.totalRawBytes']?.deltaPct, -20);
    assert.equal(alpha?.metrics['encapsulation.arrowFirstPct']?.delta, 20);
    assert.equal(alpha?.metrics['commands.npm test.durationMs']?.delta, -100);

    assert.equal(diff.entries.find((e) => e.repoKey === 'beta')?.status, 'added');
    assert.equal(diff.entries.find((e) => e.repoKey === 'legacy')?.status, 'removed');
  });
});
