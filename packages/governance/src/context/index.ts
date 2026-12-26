/**
 * Portable AI context exports.
 * @deprecated Moved to `@build-once-spa/agentic`; scheduled for removal in `@build-once-spa/governance@0.2.0` (`RFC-001 §7.4`).
 */
export {
  CONTEXT_HARNESS_INSTALL_TARGETS,
  CONTEXT_REGISTRY_INSTALL_TARGET,
  applyContextInstallPlan,
  computeContextInstallDrift,
  resolveHarnessInstallTarget,
  resolveRegistryInstallPath,
} from './contextInstall.ts';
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
} from './contextInstall.ts';
export { evaluateRuleRegistry, renderRuleDigest } from './contextRules.ts';
export { resolveContextRule } from './contextRuleResolve.ts';
export type { ContextRuleResolveOutcome, ContextRuleResolveRequest } from './contextRuleResolve.ts';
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
  ContextBundleError,
  buildContextBundle,
  writeContextBundle,
} from './contextBundle.ts';
export type {
  ContextBundleEntry,
  ContextBundleErrorCode,
  ContextBundleResult,
  ContextBundleSettings,
  ContextBundleWriteResult,
} from './contextBundle.ts';
export {
  analyzeContextDuplicates,
  formatContextDuplicateReport,
} from './contextDuplicates.ts';
export type {
  ContextDuplicateItem,
  ContextDuplicatePair,
  ContextDuplicateReport,
  ContextDuplicatesSettings,
} from './contextDuplicates.ts';
export {
  evaluateContextCoverage,
  formatContextCoverageReport,
} from './contextCoverage.ts';
export type { ContextCoverageReport, ContextCoverageSettings } from './contextCoverage.ts';
export {
  formatContextHooksReport,
  validateContextHooks,
} from './contextHooks.ts';
export type { ContextHooksOptions, ContextHooksReport, ContextHooksSettings } from './contextHooks.ts';
export {
  loadContextSources,
  loadExtendedContextSources,
  parseEnvironmentFacts,
  parseModuleDescription,
} from './contextSource.ts';
export type { LoadedContextSources } from './contextSource.ts';
export { syncContext } from './contextSync.ts';
export type { ContextSyncEntry, ContextSyncResult } from './contextSync.ts';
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
} from './contextTypes.ts';
