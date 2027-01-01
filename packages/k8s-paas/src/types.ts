import type {
  ContainerAutoscalingSpec,
  ContainerComputeSpec,
  ContainerIngressRouteSpec,
  ContainerPreviewLifecycleSpec,
  ContainerProbeSpec,
  ContainerRolloutSpec,
  ContainerWorkloadPort,
} from './ports.ts';

import type { WorkloadApiVersion, WorkloadServiceProtocol } from './workloadEnums.ts';
export type { WorkloadApiVersion, WorkloadServiceProtocol };

/** Readonly string-to-string map for workload labels, annotations, and environment variables. */
export type WorkloadStringMap = Readonly<Record<string, string>>;

/** Workload metadata identifying the deployable unit. */
export interface WorkloadMetadata {
  readonly name: string;
  readonly namespace?: string;
  readonly labels?: WorkloadStringMap;
  readonly annotations?: WorkloadStringMap;
}

/** Score-aligned file mount declaration. */
export interface WorkloadFileMountSpec {
  readonly target: string;
  readonly content?: string;
  readonly source?: string;
  readonly mode?: string;
  readonly noExpand?: boolean;
}

/** Score-aligned volume mount declaration. */
export interface WorkloadVolumeMountSpec {
  readonly source: string;
  readonly path?: string;
  readonly readOnly?: boolean;
}

/** Readonly map of file mount names to declarations. */
export type WorkloadFileMountMap = Readonly<Record<string, WorkloadFileMountSpec>>;

/** Readonly map of volume mount names to declarations. */
export type WorkloadVolumeMountMap = Readonly<Record<string, WorkloadVolumeMountSpec>>;

/** Score-aligned container specification implementing `ContainerWorkloadPort` compute & probes. */
export interface WorkloadContainerSpec {
  readonly image: string;
  readonly command?: readonly string[];
  readonly args?: readonly string[];
  readonly variables?: WorkloadStringMap;
  readonly resources: ContainerResourceRequirements;
  readonly livenessProbe: WorkloadProbeSpec;
  readonly readinessProbe: WorkloadProbeSpec;
  readonly startupProbe?: WorkloadProbeSpec;
  readonly files?: WorkloadFileMountMap;
  readonly volumes?: WorkloadVolumeMountMap;
}

/** Compute resource requests and limits for a container. */
export type ContainerResourceRequirements = ContainerComputeSpec;
/** Health probe configuration for a container. */
export type WorkloadProbeSpec = ContainerProbeSpec;
/** Ingress route specification for a workload. */
export type WorkloadRouteSpec = ContainerIngressRouteSpec;
/** Autoscaling bounds for a workload. */
export type WorkloadAutoscalingSpec = ContainerAutoscalingSpec;
/** Rollout strategy bounds for a workload. */
export type WorkloadRolloutSpec = ContainerRolloutSpec;
/** Ephemeral preview lifecycle metadata for `pr-<n>` channels. */
export type WorkloadPreviewSpec = ContainerPreviewLifecycleSpec;

/** Score-aligned service port binding. */
export interface WorkloadServicePortSpec {
  readonly port: number;
  readonly targetPort?: number;
  readonly protocol?: WorkloadServiceProtocol;
}

/** Readonly map of service port names to port bindings. */
export type WorkloadServicePortMap = Readonly<Record<string, WorkloadServicePortSpec>>;

/** Score-aligned service exposure block. */
export interface WorkloadServiceSpec {
  readonly ports: WorkloadServicePortMap;
}

/** Scalar parameter value allowed in stateful resource claim declarations. */
export type WorkloadResourceParamValue = string | number | boolean;

/** Readonly map of stateful resource claim parameters. */
export type WorkloadResourceParamMap = Readonly<Record<string, WorkloadResourceParamValue>>;

/** Score-aligned stateful resource claim (`StatefulResourceClaimPort` bridge). */
export interface WorkloadResourceClaimSpec {
  readonly type: string;
  readonly class?: string;
  readonly id?: string;
  readonly params?: WorkloadResourceParamMap;
  readonly metadata?: { readonly annotations?: WorkloadStringMap };
}

/** Readonly map of container names to container specifications. */
export type WorkloadContainerMap = Readonly<Record<string, WorkloadContainerSpec>>;

/** Readonly map of stateful resource names to claim specifications. */
export type WorkloadResourceClaimMap = Readonly<Record<string, WorkloadResourceClaimSpec>>;

/** Canonical `score.dev`-aligned WorkloadSpec implementing `ContainerWorkloadPort`. */
export interface WorkloadSpec {
  readonly apiVersion: WorkloadApiVersion;
  readonly metadata: WorkloadMetadata;
  readonly containers: WorkloadContainerMap;
  readonly service?: WorkloadServiceSpec;
  readonly resources?: WorkloadResourceClaimMap;
  readonly variables?: WorkloadStringMap;
  readonly route?: WorkloadRouteSpec;
  readonly autoscaling?: WorkloadAutoscalingSpec;
  readonly rollout?: WorkloadRolloutSpec;
  readonly preview?: WorkloadPreviewSpec;
}

import type { WorkloadErrorCode } from './workloadErrorCode.ts';
export type { WorkloadErrorCode };

/** Structured validation or policy diagnostic with optional remediation guidance. */
export interface WorkloadDiagnostic {
  readonly code: WorkloadErrorCode;
  readonly path: string;
  readonly message: string;
  readonly remediation?: string;
}

/** Options controlling `validateWorkloadSpec`. */
export interface WorkloadValidationOptions {
  readonly channel?: string;
  readonly allowMutableInLocal?: boolean;
}

/** Result returned by `validateWorkloadSpec`. */
export interface WorkloadValidationResult {
  readonly valid: boolean;
  readonly spec?: WorkloadSpec;
  readonly port?: ContainerWorkloadPort;
  readonly errors: readonly WorkloadDiagnostic[];
}
