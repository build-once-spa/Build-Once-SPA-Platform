import type {
  MetricNumericDelta,
  RepoMetricsCaptureReport,
  RepoMetricsDiffEntry,
  RepoMetricsDiffReport,
  RepoMetricsSnapshot,
} from './repoMetricsModel.ts';

const round4 = (n: number): number => Number(n.toFixed(4));
const round2 = (n: number): number => Number(n.toFixed(2));

const computeDelta = (before: number, after: number): MetricNumericDelta => {
  const delta = round4(after - before);
  const deltaPct = before === 0 ? null : round2(((after - before) / before) * 100);
  return {
    before,
    after,
    delta,
    deltaPct,
  };
};

const extractFlatNumericMetrics = (snap: RepoMetricsSnapshot): Readonly<Record<string, number>> => {
  const flat: Record<string, number> = {
    'topology.workspacePackageCount': snap.topology.workspacePackageCount,
    'topology.maxWaveDepth': snap.topology.maxWaveDepth,
    'topology.avgWaveDepth': snap.topology.avgWaveDepth,
    'topology.dependencyEdges': snap.topology.dependencyEdges,
    'topology.cycleCount': snap.topology.cycleCount,
    'topology.internalBarrelCount': snap.topology.internalBarrelCount,
    'topology.placement.total': snap.topology.placement.total,
    'topology.placement.lifecycle': snap.topology.placement.lifecycle,
    'topology.placement.islands': snap.topology.placement.islands,
    'topology.placement.gravity': snap.topology.placement.gravity,
    'encapsulation.filesScanned': snap.encapsulation.filesScanned,
    'encapsulation.maxExportsPerFile': snap.encapsulation.maxExportsPerFile,
    'encapsulation.meanExportsPerFile': snap.encapsulation.meanExportsPerFile,
    'encapsulation.maxUpwardRelativeImportDepth': snap.encapsulation.maxUpwardRelativeImportDepth,
    'encapsulation.nonArrowFunctionCount': snap.encapsulation.nonArrowFunctionCount,
    'encapsulation.arrowFirstPct': snap.encapsulation.arrowFirstPct,
    'bundleSpace.totalRawBytes': snap.bundleSpace.totalRawBytes,
    'bundleSpace.totalGzipBytes': snap.bundleSpace.totalGzipBytes,
    'bundleSpace.totalDistFiles': snap.bundleSpace.totalDistFiles,
    'bundleSpace.totalTarballBytes': snap.bundleSpace.totalTarballBytes,
    'bundleSpace.totalTarballEntries': snap.bundleSpace.totalTarballEntries,
    'packageMetadata.completenessRatio': snap.packageMetadata.completenessRatio,
  };

  for (const cmd of snap.commands) {
    flat[`commands.${cmd.command}.durationMs`] = cmd.durationMs;
  }
  if (snap.extended) {
    flat['extended.lint.violationCount'] = snap.extended.lint.violationCount;
    flat['extended.lint.warningCount'] = snap.extended.lint.warningCount;
    flat['extended.lint.likeInterfaceCount'] = snap.extended.lint.likeInterfaceCount;

    flat['extended.dxLatency.totalDurationMs'] = snap.extended.dxLatency.totalDurationMs;
    flat['extended.testHealth.testFileCount'] = snap.extended.testHealth.testFileCount;
    flat['extended.aiContext.agentsMdBytes'] = snap.extended.aiContext.agentsMdBytes;

    if (snap.extended.runtimeBudgets.distLibGzipKb !== null) {
      flat['extended.runtimeBudgets.distLibGzipKb'] = snap.extended.runtimeBudgets.distLibGzipKb;
    }
  }
  return flat;
};

const buildMetricsRecord = (
  beforeSnap: RepoMetricsSnapshot | undefined,
  afterSnap: RepoMetricsSnapshot | undefined,
): Readonly<Record<string, MetricNumericDelta>> => {
  const beforeFlat = beforeSnap ? extractFlatNumericMetrics(beforeSnap) : {};
  const afterFlat = afterSnap ? extractFlatNumericMetrics(afterSnap) : {};
  const keys = [...new Set([...Object.keys(beforeFlat), ...Object.keys(afterFlat)])].sort();
  const out: Record<string, MetricNumericDelta> = {};

  for (const key of keys) {
    out[key] = computeDelta(beforeFlat[key] ?? 0, afterFlat[key] ?? 0);
  }
  return out;
};

/** Computes deterministic Before vs. After metric deltas across captured repository snapshots. */
export const diffRepoMetrics = (
  before: RepoMetricsCaptureReport,
  after: RepoMetricsCaptureReport,
  now: () => Date = () => new Date(),
): RepoMetricsDiffReport => {
  const beforeByKey = new Map<string, RepoMetricsSnapshot>(before.repos.map((r) => [r.repoName, r]));
  const afterByKey = new Map<string, RepoMetricsSnapshot>(after.repos.map((r) => [r.repoName, r]));
  const allKeys = [...new Set([...beforeByKey.keys(), ...afterByKey.keys()])].sort();

  const entries: RepoMetricsDiffEntry[] = allKeys.map((repoKey) => {
    const b = beforeByKey.get(repoKey);
    const a = afterByKey.get(repoKey);
    const status: RepoMetricsDiffEntry['status'] = b && a ? 'matched' : a ? 'added' : 'removed';

    return {
      repoKey,
      status,
      ...(b !== undefined ? { before: b } : {}),
      ...(a !== undefined ? { after: a } : {}),
      metrics: buildMetricsRecord(b, a),
    };
  });

  return {
    schemaVersion: '1.1',
    comparedAt: now().toISOString(),
    entries,
  };
};
