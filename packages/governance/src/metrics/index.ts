export { classifyArchitectureLayers } from './layerClassifier.ts';
export { evaluateInvariantRatchet, type RatchetSnapshot } from './ratchet.ts';
export {
  captureRatchetSnapshot,
  RATCHET_BASELINE_REL_PATH,
  writeRatchetSnapshot,
  type CaptureRatchetSnapshotOptions,
} from './ratchetSnapshot.ts';
export { collectRepoBundleSpace, runTimedCommands } from './repo/repoBundleMetrics.ts';
export { collectRepoEncapsulationMetrics } from './repo/repoCodeMetrics.ts';
export { collectRepoExtendedMetrics } from './repo/repoExtendedMetrics.ts';
export { captureRepoMetrics } from './repo/repoMetricsCapture.ts';
export { executeMetricsCli, parseMetricsCliArgs } from './repo/repoMetricsCli.ts';
export { diffRepoMetrics } from './repo/repoMetricsDiff.ts';
export { formatCaptureReportMarkdown, formatDiffReportMarkdown } from './repo/repoMetricsFormatter.ts';
export { collectPackageMetadataCompleteness, discoverRepoPackageDirs } from './repo/repoPackageMetaMetrics.ts';
export { collectRepoTopologyMetrics } from './repo/repoTopologyMetrics.ts';
export { analyzeRepoTopology } from './topoAnalyzer.ts';
export { extractModuleTopoGraphs } from './topoGraphBuilder.ts';
export { summarizeGraphMetrics } from './topoTarjan.ts';
export type {
  AnalyzeTopologyOptions,
  ExtractedTopoGraphs,
  MetricsSchemaVersion,
  TopoGraphMetrics,
  TopologicalAnalysisReport,
} from './types.ts';
export type {
  CaptureRepoMetricsOptions,
  DistDirMetric,
  MetricNumericDelta,
  PackTarballMetric,
  PackageJsonFieldCoverage,
  RepoAiContextExtendedMetrics,
  RepoBundleSpaceMetrics,
  RepoDxLatencyExtendedMetrics,
  RepoEncapsulationMetrics,
  RepoExtendedMetrics,
  RepoGraphTopologyMetrics,
  RepoLintExtendedMetrics,
  RepoManifestCompletenessMetrics,
  RepoMetricsCaptureReport,
  RepoMetricsDiffEntry,
  RepoMetricsDiffReport,
  RepoMetricsSnapshot,
  RepoPlacementHits,
  RepoRuntimeBudgetsExtendedMetrics,
  RepoTestHealthExtendedMetrics,
  TimedCommandResult,
} from './repo/repoMetricsModel.ts';
