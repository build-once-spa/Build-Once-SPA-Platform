import {
  buildContextReport,
  buildHandoff,
  checkContext,
  defaultHandoffProbe,
  defineGovernanceConfig,
  formatContextReport,
  initContext,
  loadContextSources,
  loadGovernanceConfig,
  pinFromManifest,
  renderContextBody,
  renderForKind,
  resolveRfcPin,
  syncContext,
  writeHandoff,
  type AiContextConfig,
  type ContextFinding,
  type ContextFindingCode,
  type ContextFindingSeverity,
  type ContextModule,
  type ContextReport,
  type ContextSources,
  type EnvironmentFact,
  type GovernanceConfig,
  type HandoffProbe,
  type ManifestLoader,
  type RenderedTarget,
  type RfcPin,
} from '@build-once-spa/governance';

/** Identity helper providing type-safe autocomplete for `build-once-spa.config.ts` agentic sections. */
export function defineAgenticConfig(config: GovernanceConfig): GovernanceConfig {
  return defineGovernanceConfig(config);
}

export {
  buildContextReport,
  buildHandoff,
  checkContext,
  defaultHandoffProbe,
  formatContextReport,
  initContext,
  loadContextSources,
  loadGovernanceConfig,
  pinFromManifest,
  renderContextBody,
  renderForKind,
  resolveRfcPin,
  syncContext,
  writeHandoff,
};

export type {
  AiContextConfig,
  ContextFinding,
  ContextFindingCode,
  ContextFindingSeverity,
  ContextModule,
  ContextReport,
  ContextSources,
  EnvironmentFact,
  GovernanceConfig,
  HandoffProbe,
  ManifestLoader,
  RenderedTarget,
  RfcPin,
};
