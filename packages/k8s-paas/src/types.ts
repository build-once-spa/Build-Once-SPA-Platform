import type {
  ContainerAutoscalingSpec,
  ContainerComputeSpec,
  ContainerIngressRouteSpec,
  ContainerPreviewLifecycleSpec,
  ContainerProbeSpec,
  ContainerRolloutSpec,
  ContainerWorkloadPort,
} from './ports.ts';

/** Supported `score.dev`-aligned WorkloadSpec API version. */
export type WorkloadApiVersion = 'score.dev/v1b1';

/** Workload metadata identifying the deployable unit. */
export interface WorkloadMetadata {
  readonly name: string;
  readonly namespace?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly annotations?: Readonly<Record<string, string>>;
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

/** Score-aligned container specification implementing `ContainerWorkloadPort` compute & probes. */
export interface WorkloadContainerSpec {
  readonly image: string;
  readonly command?: readonly string[];
  readonly args?: readonly string[];
  readonly variables?: Readonly<Record<string, string>>;
  readonly resources: ContainerResourceRequirements;
  readonly livenessProbe: WorkloadProbeSpec;
  readonly readinessProbe: WorkloadProbeSpec;
  readonly startupProbe?: WorkloadProbeSpec;
  readonly files?: Readonly<Record<string, WorkloadFileMountSpec>>;
  readonly volumes?: Readonly<Record<string, WorkloadVolumeMountSpec>>;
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
  readonly protocol?: 'TCP' | 'UDP';
}

/** Score-aligned service exposure block. */
export interface WorkloadServiceSpec {
  readonly ports: Readonly<Record<string, WorkloadServicePortSpec>>;
}

/** Score-aligned stateful resource claim (`StatefulResourceClaimPort` bridge). */
export interface WorkloadResourceClaimSpec {
  readonly type: string;
  readonly class?: string;
  readonly id?: string;
  readonly params?: Readonly<Record<string, string | number | boolean>>;
  readonly metadata?: { readonly annotations?: Readonly<Record<string, string>> };
}

/** Canonical `score.dev`-aligned WorkloadSpec implementing `ContainerWorkloadPort`. */
export interface WorkloadSpec {
  readonly apiVersion: WorkloadApiVersion;
  readonly metadata: WorkloadMetadata;
  readonly containers: Readonly<Record<string, WorkloadContainerSpec>>;
  readonly service?: WorkloadServiceSpec;
  readonly resources?: Readonly<Record<string, WorkloadResourceClaimSpec>>;
  readonly variables?: Readonly<Record<string, string>>;
  readonly route?: WorkloadRouteSpec;
  readonly autoscaling?: WorkloadAutoscalingSpec;
  readonly rollout?: WorkloadRolloutSpec;
  readonly preview?: WorkloadPreviewSpec;
}

/** Machine-readable error codes emitted by `WorkloadSpec` validation and policy checks. */
export type WorkloadErrorCode =
  | 'INVALID_SCHEMA'
  | 'UNKNOWN_KEY'
  | 'SECRET_LEAK'
  | 'MUTABLE_IMAGE_REFERENCE'
  | 'INVALID_IMAGE_DIGEST'
  | 'INVALID_CHANNEL'
  | 'INVALID_OVERLAY';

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
