/**
 * Portable AI context exports.
 * @deprecated Moved to `@build-once-spa/agentic`; scheduled for removal in `@build-once-spa/governance@0.2.0` (`RFC-001 §7.4`).
 */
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
export { defaultHandoffProbe } from './contextHandoffProbe.ts';
export type { HandoffPr, HandoffProbe } from './contextHandoffProbe.ts';
export { initContext } from './contextInit.ts';
export type { ContextInitAction } from './contextInit.ts';
export { pinFromManifest, resolveRfcPin } from './contextPins.ts';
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
export {
  CONTEXT_HARNESS_INSTALL_TARGETS,
  CONTEXT_REGISTRY_INSTALL_TARGET,
  applyContextInstallPlan,
  computeContextInstallDrift,
  resolveHarnessInstallTarget,
  resolveRegistryInstallPath,
} from './install/index.ts';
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
} from './install/index.ts';
export { evaluateRuleRegistry, renderRuleDigest, resolveContextRule } from './rules/index.ts';
export type { ContextRuleResolveOutcome, ContextRuleResolveRequest } from './rules/index.ts';
export {
  ContextBundleError,
  analyzeContextDuplicates,
  buildContextBundle,
  evaluateContextCoverage,
  formatContextCoverageReport,
  formatContextDuplicateReport,
  formatContextHooksReport,
  validateContextHooks,
  writeContextBundle,
} from './tools/index.ts';
export type {
  ContextBundleEntry,
  ContextBundleErrorCode,
  ContextBundleResult,
  ContextBundleSettings,
  ContextBundleWriteResult,
  ContextCoverageReport,
  ContextCoverageSettings,
  ContextDuplicateItem,
  ContextDuplicatePair,
  ContextDuplicateReport,
  ContextDuplicatesSettings,
  ContextHooksOptions,
  ContextHooksReport,
  ContextHooksSettings,
} from './tools/index.ts';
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
