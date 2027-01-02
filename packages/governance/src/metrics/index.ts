export { AntiMetricsValidationError, DEFAULT_ANTI_METRICS_CONFIG, resolveAntiMetricsConfig } from './guardrails/antiMetricsConfig.ts';
export { evaluateAntiMetricsGuardrails } from './guardrails/antiMetricsEvaluator.ts';
export { formatAntiMetricsReportMarkdown } from './guardrails/antiMetricsFormatter.ts';
export { ANTI_METRICS_VIOLATION_CODE, isAntiMetricsViolationCode } from './guardrails/antiMetricsRegistries.ts';
export { ANTI_METRICS_SCHEMA_VERSION, LEGACY_ASSESSMENT_SCOPE, isLegacyAssessmentScope } from './guardrails/antiMetricsScopeRegistries.ts';
export { EVALUATION_TRACK, METRIC_SIGNAL_KIND, isEvaluationTrack, isMetricSignalKind } from './guardrails/antiMetricsSignalRegistries.ts';
export { ANTI_METRICS_REPORT_JSON_SCHEMA, validateAntiMetricsInput } from './guardrails/antiMetricsSchema.ts';
export type {
  AntiMetricsGuardrailConfig,
  AntiMetricsGuardrailInput,
  AntiMetricsGuardrailReport,
  AntiMetricsSchemaVersion,
  AntiMetricsViolation,
  AntiMetricsViolationCode,
  CollaborationSignalInput,
  EvaluationTrack,
  LegacyAssessmentScope,
  LegacyDebtAssessmentInput,
  LevelDecisionCandidateInput,
  MetricSignalKind,
} from './guardrails/types.ts';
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
export { attributeSophistication } from './sophAttribution.ts';
export {
  DEFAULT_SOPH_ATTRIBUTION_CONFIG,
  SophAttributionValidationError,
  resolveSophAttributionConfig,
} from './soph/sophConfig.ts';
export { formatSophAttributionCsv, formatSophAttributionMarkdown } from './soph/sophFormatter.ts';
export {
  SOPH_ATTRIBUTION_ERROR_CODE,
  SOPH_ATTRIBUTION_ERROR_REGISTRY,
  SOPH_LANGUAGE,
  isSophAttributionErrorCode,
  isSophLanguage,
} from './soph/sophLanguageRegistries.ts';
export type { SophAttributionErrorDescriptor } from './soph/sophLanguageRegistries.ts';
export {
  SOPH_ATTRIBUTION_KIND,
  SOPH_ATTRIBUTION_SCHEMA_VERSION,
  isSophAttributionKind,
} from './soph/sophRegistries.ts';
export { SOPH_ATTRIBUTION_REPORT_JSON_SCHEMA, validateSophAttributionInput } from './soph/sophSchema.ts';
export { detectSophLanguage, scoreLanguageSophistication } from './soph/sophLanguagePatterns.ts';
export type {
  SophAttributionConfig,
  SophAttributionErrorCode,
  SophAttributionInput,
  SophAttributionKind,
  SophAttributionReport,
  SophAttributionSchemaVersion,
  SophAttributionTotals,
  SophAuthorSummary,
  SophChangeRecordInput,
  SophFileAttribution,
  SophLanguage,
} from './soph/types.ts';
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
