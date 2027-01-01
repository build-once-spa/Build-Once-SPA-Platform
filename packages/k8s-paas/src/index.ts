export type {
  ContainerAutoscalingSpec, ContainerComputeSpec, ContainerIngressRouteSpec, ContainerPreviewLifecycleSpec,
  ContainerProbeSpec, ContainerProbesContract, ContainerRolloutSpec, ContainerWorkloadPort,
} from './ports.ts';
export { isWorkloadErrorCode, WORKLOAD_ERROR_CODE } from './workloadErrorCode.ts';
export type {
  ContainerResourceRequirements, WorkloadApiVersion, WorkloadAutoscalingSpec, WorkloadContainerSpec,
  WorkloadDiagnostic, WorkloadErrorCode, WorkloadFileMountSpec, WorkloadMetadata, WorkloadPreviewSpec,
  WorkloadProbeSpec, WorkloadResourceClaimSpec, WorkloadRolloutSpec, WorkloadRouteSpec,
  WorkloadServicePortSpec, WorkloadServiceSpec, WorkloadSpec, WorkloadValidationOptions,
  WorkloadValidationResult, WorkloadVolumeMountSpec,
} from './types.ts';
export { WORKLOAD_SPEC_API_VERSION, WORKLOAD_SPEC_JSON_SCHEMA, WorkloadSpecError } from './workloadSchema.ts';
export { assertValidWorkloadSpec, toContainerWorkloadPort, validateWorkloadSpec } from './workloadValidate.ts';
export {
  assertOciDigestPolicy, evaluateWorkloadOciDigests, parseOciImageReference, validateOciImagePolicy,
  type ParsedOciImageRef,
} from './ociDigestPolicy.ts';
export {
  applyReleaseChannelToWorkload, mergeWorkloadChannelOverlay, type MergeWorkloadOverlayOptions,
  type ReleaseChannelOverlayLike, type ResolvedWorkloadOverlay, type WorkloadChannelOverlayConfig,
  type WorkloadOverlayLayer, type WorkloadOverlaySource,
} from './channelOverlay.ts';
export {
  canonicalizeValue, serializeManifestBundleYaml, toCanonicalJson, toCanonicalYaml,
} from './compiler/canonicalSerialize.ts';
export type {
  CompileK8sManifestsOptions, CompiledK8sManifests, K8sCompileContext, K8sManifestObject, K8sResourceMetadata,
} from './compiler/types.ts';
export { compileK8sManifests } from './compiler/compileManifests.ts';
export { createInMemorySsaClient } from './ssa/memorySsaClient.ts';
export { executeSsaApply, formatSsaConflictSummary, K8S_SSA_FIELD_MANAGER } from './ssa/ssaExecutor.ts';
export type {
  K8sSsaApplyOutcome, K8sSsaApplyRequest, K8sSsaClient, K8sSsaConflict,
  SsaExecutionReport, SsaExecutorOptions, SsaResourceReport,
} from './ssa/types.ts';
export {
  buildEphemeralPrNamespaceBundle, formatPrNamespaceName, PR_NAMESPACE_METADATA, provisionEphemeralPrNamespace,
} from './preview/prNamespace.ts';
export type {
  EphemeralPrNamespaceBundle, EphemeralPrNamespaceOptions, PrNamespaceLimitRangeSpec,
  PrNamespaceQuotaSpec, ProvisionEphemeralPrNamespaceOptions, ProvisionEphemeralPrNamespaceResult,
} from './preview/types.ts';
export { PROTECTED_SYSTEM_NAMESPACES, reapExpiredPrNamespaces } from './reaper/ttlReaper.ts';
export type {
  K8sNamespaceRecord, K8sNamespaceReaperClient, NamespaceResourceUsage, ReclaimedResourcesSummary,
  ReaperDecisionAction, ReaperNamespaceDecision, ReaperOptions, ReaperReport,
} from './reaper/types.ts';
export { createCiSmokeWorkloadSpec, emitCiManifestFixtures, writeCiManifestFixtures } from './ci/fixtureEmitter.ts';
export {
  buildKubeconformArgs, createNodeCommandRunner, DEFAULT_GATEWAY_API_SCHEMA_LOCATION,
  DEFAULT_KUBERNETES_VERSION, runKubeconform,
} from './ci/kubeconformRunner.ts';
export { collectK8sFailureDiagnostics, formatK8sDiagnosticsReport } from './ci/diagnostics.ts';
export { parseCiCliArgs, runCiCli, type ParsedCiCliCommand } from './ci/cli.ts';
export type {
  CiCommandRequest, CiCommandResult, CiCommandRunner, DiagnosticCollectionOptions, DiagnosticSection,
  EmittedFixtureBundle, FixtureWorkloadOptions, K8sFailureDiagnostics, KubeconformRunnerOptions,
  KubeconformValidationResult, WrittenFixtureFiles,
} from './ci/types.ts';
export { buildArgoCdApplication } from './gitops/argocdEmitter.ts';
export { buildFluxKustomization } from './gitops/fluxEmitter.ts';
export { emitGitOpsBundle } from './gitops/gitopsBundleEmitter.ts';
export { GITOPS_PROVIDERS, GITOPS_SYNC_MODES, isGitOpsProvider, isGitOpsSyncMode } from './gitops/gitopsValidation.ts';
export type {
  GitOpsBundle, GitOpsBundleFile, GitOpsBundleOptions, GitOpsProvider, GitOpsSyncMode,
} from './gitops/types.ts';
export { DEFAULT_CANARY_WEIGHT_STEPS, planCanaryWeightShift } from './canary/canaryPlanner.ts';
export {
  CANARY_GATE_KINDS, isCanaryGateKind, validateCanarySteps, validateCanaryWeightPair,
} from './canary/canaryValidation.ts';
export type {
  CanaryBackendRef, CanaryGateKind, CanaryHealthGate, CanaryPlanOptions,
  CanaryWeightPair, CanaryWeightShiftPlan, CanaryWeightStep,
} from './canary/types.ts';
