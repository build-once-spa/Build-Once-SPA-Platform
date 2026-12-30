export type {
  ContainerAutoscalingSpec,
  ContainerComputeSpec,
  ContainerIngressRouteSpec,
  ContainerPreviewLifecycleSpec,
  ContainerProbeSpec,
  ContainerProbesContract,
  ContainerRolloutSpec,
  ContainerWorkloadPort,
} from './ports.ts';

export type {
  ContainerResourceRequirements,
  WorkloadApiVersion,
  WorkloadAutoscalingSpec,
  WorkloadContainerSpec,
  WorkloadDiagnostic,
  WorkloadErrorCode,
  WorkloadFileMountSpec,
  WorkloadMetadata,
  WorkloadPreviewSpec,
  WorkloadProbeSpec,
  WorkloadResourceClaimSpec,
  WorkloadRolloutSpec,
  WorkloadRouteSpec,
  WorkloadServicePortSpec,
  WorkloadServiceSpec,
  WorkloadSpec,
  WorkloadValidationOptions,
  WorkloadValidationResult,
  WorkloadVolumeMountSpec,
} from './types.ts';

export { WORKLOAD_SPEC_API_VERSION, WORKLOAD_SPEC_JSON_SCHEMA, WorkloadSpecError } from './workloadSchema.ts';
export {
  assertValidWorkloadSpec,
  toContainerWorkloadPort,
  validateWorkloadSpec,
} from './workloadValidate.ts';
export {
  assertOciDigestPolicy,
  evaluateWorkloadOciDigests,
  parseOciImageReference,
  validateOciImagePolicy,
  type ParsedOciImageRef,
} from './ociDigestPolicy.ts';
export {
  applyReleaseChannelToWorkload,
  mergeWorkloadChannelOverlay,
  type MergeWorkloadOverlayOptions,
  type ReleaseChannelOverlayLike,
  type ResolvedWorkloadOverlay,
  type WorkloadChannelOverlayConfig,
  type WorkloadOverlayLayer,
  type WorkloadOverlaySource,
} from './channelOverlay.ts';
export {
  canonicalizeValue,
  serializeManifestBundleYaml,
  toCanonicalJson,
  toCanonicalYaml,
} from './compiler/canonicalSerialize.ts';
export type {
  CompileK8sManifestsOptions,
  CompiledK8sManifests,
  K8sCompileContext,
  K8sManifestObject,
  K8sResourceMetadata,
} from './compiler/types.ts';
export { compileK8sManifests } from './compiler/compileManifests.ts';

export { createInMemorySsaClient } from './ssa/memorySsaClient.ts';
export { executeSsaApply, formatSsaConflictSummary, K8S_SSA_FIELD_MANAGER } from './ssa/ssaExecutor.ts';
export {
  type K8sSsaApplyOutcome,
  type K8sSsaApplyRequest,
  type K8sSsaClient,
  type K8sSsaConflict,
  type SsaExecutionReport,
  type SsaExecutorOptions,
  type SsaResourceReport,
} from './ssa/types.ts';

export {
  buildEphemeralPrNamespaceBundle,
  formatPrNamespaceName,
  PR_NAMESPACE_METADATA,
  provisionEphemeralPrNamespace,
} from './preview/prNamespace.ts';
export {
  type EphemeralPrNamespaceBundle,
  type EphemeralPrNamespaceOptions,
  type PrNamespaceLimitRangeSpec,
  type PrNamespaceQuotaSpec,
  type ProvisionEphemeralPrNamespaceOptions,
  type ProvisionEphemeralPrNamespaceResult,
} from './preview/types.ts';

export { PROTECTED_SYSTEM_NAMESPACES, reapExpiredPrNamespaces } from './reaper/ttlReaper.ts';
export {
  type K8sNamespaceRecord,
  type K8sNamespaceReaperClient,
  type NamespaceResourceUsage,
  type ReclaimedResourcesSummary,
  type ReaperDecisionAction,
  type ReaperNamespaceDecision,
  type ReaperOptions,
  type ReaperReport,
} from './reaper/types.ts';

export {
  createCiSmokeWorkloadSpec,
  emitCiManifestFixtures,
  writeCiManifestFixtures,
} from './ci/fixtureEmitter.ts';
export {
  buildKubeconformArgs,
  createNodeCommandRunner,
  DEFAULT_GATEWAY_API_SCHEMA_LOCATION,
  DEFAULT_KUBERNETES_VERSION,
  runKubeconform,
} from './ci/kubeconformRunner.ts';
export {
  collectK8sFailureDiagnostics,
  formatK8sDiagnosticsReport,
} from './ci/diagnostics.ts';
export { parseCiCliArgs, runCiCli, type ParsedCiCliCommand } from './ci/cli.ts';
export type {
  CiCommandRequest,
  CiCommandResult,
  CiCommandRunner,
  DiagnosticCollectionOptions,
  DiagnosticSection,
  EmittedFixtureBundle,
  FixtureWorkloadOptions,
  K8sFailureDiagnostics,
  KubeconformRunnerOptions,
  KubeconformValidationResult,
  WrittenFixtureFiles,
} from './ci/types.ts';
