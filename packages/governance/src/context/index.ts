/**
 * Portable AI context exports.
 * @deprecated Moved to `@build-once-spa/agentic`; scheduled for removal in `@build-once-spa/governance@0.2.0` (`RFC-001 §7.4`).
 */
export { compileBaseContextFromManifest } from './compileBaseContext.ts';
export type {
  CompileBaseContextOptions,
  CompileBaseContextResult,
  RfcManifestInput,
  RfcManifestRuleInput,
} from './compileBaseContext.ts';
export { checkContext } from './contextCheck.ts';
export type { ContextCheckInput, ContextCheckResult } from './contextCheck.ts';
export {
  scanAbsolutePaths,
  scanHandTypedPins,
  scanSecrets,
  scanStaleEnvFacts,
} from './contextFindings.ts';
export {
  HANDOFF_SECTIONS,
  buildHandoff,
  parseHandoffNotes,
  writeHandoff,
} from './contextHandoff.ts';
export { compactHandoffLedger } from './contextHandoffCompact.ts';
export type { CompactHandoffResult } from './contextHandoffCompact.ts';
export { defaultHandoffProbe } from './contextHandoffProbe.ts';
export type { HandoffPr, HandoffProbe } from './contextHandoffProbe.ts';
export { compileRuleRegistryFromManifest, resolveLiveManifestForSync } from './rules/liveManifestSync.ts';
export type { LiveManifestSyncOutcome } from './rules/liveManifestSync.ts';
export { initContext } from './contextInit.ts';
export type { ContextInitAction } from './contextInit.ts';
export { checkRfcPinConsistency, pinFromManifest, resolveRfcPin } from './contextPins.ts';
export type { ManifestLoader } from './contextPins.ts';
export {
  GENERATED_HEADER,
  PIN_COMMENT,
  renderContextBody,
  renderForKind,
  renderTargets,
} from './contextRender.ts';
export { buildContextReport, formatContextReport } from './contextReport.ts';
export type { ContextLayerRow, ContextReport } from './contextReport.ts';
export {
  loadContextSources,
  loadExtendedContextSources,
  parseEnvironmentFacts,
  parseModuleDescription,
} from './contextSource.ts';
export type { LoadedContextSources } from './contextSource.ts';
export { syncContext } from './contextSync.ts';
export type { ContextSyncEntry, ContextSyncResult } from './contextSync.ts';
export { applyContextInstallPlan, computeContextInstallDrift } from './install/contextInstall.ts';
export {
  CONTEXT_HARNESS_INSTALL_TARGETS,
  CONTEXT_REGISTRY_INSTALL_TARGET,
  resolveHarnessInstallTarget,
  resolveRegistryInstallPath,
} from './install/installTargets.ts';
export type {
  ContextHarnessInstallTarget,
  ContextInstallApplyResult,
  ContextInstallDirectorySpec,
  ContextInstallDrift,
  ContextInstallDriftKind,
  ContextInstallFileSpec,
  ContextInstallPlan,
  ContextInstallPointerSpec,
  ContextInstallReport,
  ContextInstallRoots,
} from './install/types.ts';
export { resolveContextRule } from './rules/contextRuleResolve.ts';
export { evaluateRuleRegistry, renderRuleDigest } from './rules/contextRules.ts';
export type { ContextRuleResolveOutcome, ContextRuleResolveRequest } from './rules/contextRuleResolve.ts';
export { CONTEXT_BUNDLE_ERROR_REGISTRY, ContextBundleError, buildContextBundle, writeContextBundle } from './tools/contextBundle.ts';
export { evaluateContextCoverage, formatContextCoverageReport } from './tools/contextCoverage.ts';
export { analyzeContextDuplicates, formatContextDuplicateReport } from './tools/contextDuplicates.ts';
export { formatContextHooksReport, validateContextHooks } from './tools/contextHooks.ts';
export type {
  ContextBundleEntry,
  ContextBundleErrorCode,
  ContextBundleErrorDescriptor,
  ContextBundleResult,
  ContextBundleSettings,
  ContextBundleWriteResult,
} from './tools/contextBundle.ts';
export type { ContextCoverageReport, ContextCoverageSettings } from './tools/contextCoverage.ts';
export type {
  ContextDuplicateItem,
  ContextDuplicatePair,
  ContextDuplicateReport,
  ContextDuplicatesSettings,
} from './tools/contextDuplicates.ts';
export type { ContextHooksOptions, ContextHooksReport, ContextHooksSettings } from './tools/contextHooks.ts';
export type {
  AiContextSettings,
  ContextFinding,
  ContextFindingCode,
  ContextFindingSeverity,
  ContextModule,
  ContextRulePatch,
  ContextRuleRecord,
  ContextRuleRegistry,
  ContextRuleRegistryEvaluation,
  ContextRuleRegistrySource,
  ContextRuleScope,
  ContextRuleTier,
  ContextSources,
  EnvironmentFact,
  RenderedTarget,
  RfcPin,
} from './types.ts';
