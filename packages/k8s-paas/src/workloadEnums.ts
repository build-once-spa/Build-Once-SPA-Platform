/** Supported `score.dev`-aligned WorkloadSpec API versions. */
export const WORKLOAD_API_VERSION = Object.freeze({
  SCORE_V1B1: 'score.dev/v1b1',
} as const);

const WORKLOAD_API_VERSION_SET: ReadonlySet<string> = new Set(Object.values(WORKLOAD_API_VERSION));

/** Supported `score.dev`-aligned WorkloadSpec API version. */
export type WorkloadApiVersion = (typeof WORKLOAD_API_VERSION)[keyof typeof WORKLOAD_API_VERSION];

/** Runtime type guard for `WorkloadApiVersion`. */
export const isWorkloadApiVersion = (value: unknown): value is WorkloadApiVersion =>
  typeof value === 'string' && WORKLOAD_API_VERSION_SET.has(value);

/** Supported transport protocols for `WorkloadServicePortSpec`. */
export const WORKLOAD_SERVICE_PROTOCOL = Object.freeze({
  TCP: 'TCP',
  UDP: 'UDP',
} as const);

const WORKLOAD_SERVICE_PROTOCOL_SET: ReadonlySet<string> = new Set(Object.values(WORKLOAD_SERVICE_PROTOCOL));

/** Supported transport protocol for a workload service port. */
export type WorkloadServiceProtocol = (typeof WORKLOAD_SERVICE_PROTOCOL)[keyof typeof WORKLOAD_SERVICE_PROTOCOL];

/** Runtime type guard for `WorkloadServiceProtocol`. */
export const isWorkloadServiceProtocol = (value: unknown): value is WorkloadServiceProtocol =>
  typeof value === 'string' && WORKLOAD_SERVICE_PROTOCOL_SET.has(value);

/** Default container and service port used when a workload port is omitted. */
export const DEFAULT_K8S_CONTAINER_PORT = 8080 as const;

/** Kubernetes core API group version (`v1`) for `Namespace` and `Service` manifests. */
export const K8S_CORE_API_VERSION = 'v1' as const;
