export { createSpaArtifactBucket } from './createArtifactBucket.ts';
export { createSpaCachePolicies } from './createCachePolicies.ts';
export {
  attachDomainAliasRecords,
  resolveCustomDomain,
  type CustomDomainConfig,
} from './createCustomDomain.ts';
export {
  createSpaDistributionBehaviors,
  type SpaDistributionBehaviorOptions,
} from './createDistributionBehaviors.ts';
export type * from './types.ts';
export { createSpaCfnOutputs } from './createOutputs.ts';
export {
  RUNTIME_CONFIG_SCHEMA_VERSION,
  attachRuntimeConfigOverlayOutput,
  createSignedRuntimeConfigOverlayArtifact,
  emitRuntimeConfigOverlayArtifact,
  verifySignedRuntimeConfigOverlayArtifact,
  type CreateRuntimeConfigOverlayOptions,
  type EmitRuntimeConfigOverlayResult,
  type RuntimeConfigOverlayArtifact,
} from './runtimeConfigOverlay.ts';
