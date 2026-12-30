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
