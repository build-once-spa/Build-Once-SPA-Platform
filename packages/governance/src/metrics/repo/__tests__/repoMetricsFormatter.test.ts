import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diffRepoMetrics } from '../repoMetricsDiff.ts';
import { formatCaptureReportMarkdown, formatDiffReportMarkdown } from '../repoMetricsFormatter.ts';
import type { RepoMetricsCaptureReport } from '../repoMetricsModel.ts';

describe('repoMetricsFormatter', () => {
  it('renders readable markdown tables for capture and diff reports', () => {
    const capture: RepoMetricsCaptureReport = {
      schemaVersion: '1.1',
      capturedAt: '2026-01-01T00:00:00.000Z',
      toolVersion: '0.39.0',
      captureCommand: 'metrics capture --root .',
      repos: [{
        repoName: 'demo-repo',
        rootDir: '/tmp/demo-repo',
        repoCommitSha: 'deadbeef1234',
        topology: {
          workspacePackageCount: 1, maxWaveDepth: 1, avgWaveDepth: 1, dependencyEdges: 0,
          cycleCount: 0, workspaceCycleCount: 0, moduleCycleCount: 0, internalBarrelCount: 0,
          placement: {
            total: 1,
            lifecycle: 0,
            islands: 1,
            gravity: 0,
          },
        },
        encapsulation: {
          filesScanned: 4, maxExportsPerFile: 2, meanExportsPerFile: 1.5,
          maxUpwardRelativeImportDepth: 1, nonArrowFunctionCount: 0, arrowFunctionCount: 3, arrowFirstPct: 100,
        },
        bundleSpace: {
          distDirs: [{
            path: 'dist',
            fileCount: 2,
            rawBytes: 2048,
            gzipBytes: 1024,
          }],
          totalRawBytes: 2048, totalGzipBytes: 1024, totalDistFiles: 2,
          tarballs: [], totalTarballBytes: 0, totalTarballEntries: 0,
        },
        packageMetadata: {
          manifestsScanned: 1, passedChecks: 8, totalChecks: 8, completenessRatio: 1,
          fieldHits: {
            typeModule: 1,
            sideEffects: 1,
            packageJsonExport: 1,
            engines: 1,
            packageManager: 1,
            repository: 1,
            homepage: 1,
            bugs: 1,
          },
        },
        commands: [{
          command: 'npm test',
          ok: true,
          exitCode: 0,
          durationMs: 42,
        }],
      }],
    };

    const capMd = formatCaptureReportMarkdown(capture);
    assert.match(capMd, /# Repository Metrics Capture Report/);
    assert.match(capMd, /Tool:.*`v0\.39\.0`/);
    assert.match(capMd, /Command:.*`metrics capture --root \.`/);
    assert.match(capMd, /Commit SHA \| `deadbeef1234`/);
    assert.match(capMd, /demo-repo/);
    assert.match(capMd, /2\.0 KB \/ 1\.0 KB/);
    assert.match(capMd, /npm test/);

    const diffMd = formatDiffReportMarkdown(diffRepoMetrics(capture, capture));
    assert.match(diffMd, /# Repository Metrics Before vs\. After Diff/);
    assert.match(diffMd, /demo-repo.*\(matched\)/);
  });
});
