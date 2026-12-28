import {
  defineGovernanceConfig,
  loadGovernanceConfig,
  type GovernanceConfig,
} from '@build-once-spa/governance/config';
import {
  HANDOFF_ARTIFACT_TEMPLATE,
  renderHandoffArtifactTemplate,
  validateHandoffArtifacts,
} from '@build-once-spa/governance/handoff';

/** Identity helper providing type-safe autocomplete for `build-once-spa.config.ts` agentic sections. */
export function defineAgenticConfig(config: GovernanceConfig): GovernanceConfig {
  return defineGovernanceConfig(config);
}

export { loadGovernanceConfig };
export {
  HANDOFF_ARTIFACT_TEMPLATE,
  renderHandoffArtifactTemplate,
  validateHandoffArtifacts,
};

export {
  ContextBundleError,
  analyzeContextDuplicates,
  buildContextBundle,
  buildContextReport,
  buildHandoff,
  checkContext,
  defaultHandoffProbe,
  evaluateRuleRegistry,
  evaluateContextCoverage,
  formatContextHooksReport,
  formatContextDuplicateReport,
  formatContextCoverageReport,
  formatContextReport,
  initContext,
  loadContextSources,
  loadExtendedContextSources,
  pinFromManifest,
  renderContextBody,
  renderForKind,
  renderRuleDigest,
  resolveContextRule,
  resolveRfcPin,
  syncContext,
  validateContextHooks,
  writeContextBundle,
  writeHandoff,
  CONTEXT_HARNESS_INSTALL_TARGETS,
  CONTEXT_REGISTRY_INSTALL_TARGET,
  applyContextInstallPlan,
  computeContextInstallDrift,
  resolveHarnessInstallTarget,
  resolveRegistryInstallPath,
} from '@build-once-spa/governance/context';

export {
  AGENTIC_BASE_CONTEXT_DIR,
  AGENTIC_BASE_RULES_REGISTRY_PATH,
  resolveAgenticBaseContextDir,
  resolveAgenticBaseRulesRegistryPath,
} from './baseContext.ts';

export type * from './types.ts';
