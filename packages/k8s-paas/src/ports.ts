/** Compute requests and hard limits required by `ContainerWorkloadPort`. */
export interface ContainerComputeSpec {
  readonly requests: { readonly cpu: string; readonly memory: string };
  readonly limits: { readonly cpu: string; readonly memory: string };
}

/** Health probe contract required by `ContainerWorkloadPort`. */
export interface ContainerProbeSpec {
  readonly path: string;
  readonly port: number;
  readonly periodSeconds?: number;
  readonly timeoutSeconds?: number;
  readonly failureThreshold?: number;
  readonly initialDelaySeconds?: number;
}

/** Liveness, readiness, and optional startup probes for zero-downtime rollouts. */
export interface ContainerProbesContract {
  readonly liveness: ContainerProbeSpec;
  readonly readiness: ContainerProbeSpec;
  readonly startup?: ContainerProbeSpec;
}

/** Cloud-agnostic HTTP(S) ingress and routing contract. */
export interface ContainerIngressRouteSpec {
  readonly host: string;
  readonly pathPrefix: string;
  readonly tls?: boolean;
  readonly corsAllowOrigins?: readonly string[];
  readonly splitCacheHeaders?: boolean;
  readonly canaryWeight?: number;
}

/** Bounded horizontal autoscaling contract (`0..N` or `1..N`). */
export interface ContainerAutoscalingSpec {
  readonly minReplicas: number;
  readonly maxReplicas: number;
  readonly targetCpuUtilization?: number;
  readonly targetMemoryUtilization?: number;
  readonly targetRps?: number;
}

/** Rolling update and traffic-split rollout contract. */
export interface ContainerRolloutSpec {
  readonly maxSurge: string | number;
  readonly maxUnavailable: string | number;
  readonly canaryWeight?: number;
}

/** Ephemeral PR preview lifecycle contract (`pr-<n>`). */
export interface ContainerPreviewLifecycleSpec {
  readonly ttlSeconds?: number;
  readonly robotsNoIndex?: boolean;
}

/**
 * Cloud-agnostic L4 container workload capability port (`RFC-002 §1.6` / `engineering-rfcs#151`).
 * Abstracts compute, `@sha256` digest identity, ingress, autoscaling, probes, and rollout bounds
 * without leaking Kubernetes `PodSpec`/`Deployment` or cloud-vendor APIs.
 */
export interface ContainerWorkloadPort {
  readonly workloadName: string;
  readonly imageDigest: string;
  readonly ports: readonly number[];
  readonly compute: ContainerComputeSpec;
  readonly probes: ContainerProbesContract;
  readonly ingress?: ContainerIngressRouteSpec;
  readonly autoscaling?: ContainerAutoscalingSpec;
  readonly rollout?: ContainerRolloutSpec;
  readonly preview?: ContainerPreviewLifecycleSpec;
}
