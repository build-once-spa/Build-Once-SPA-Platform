/** Frozen closed-world map of `WorkloadSpec` validation and policy error codes. */
export const WORKLOAD_ERROR_CODE = Object.freeze({
  INVALID_SCHEMA: 'INVALID_SCHEMA',
  UNKNOWN_KEY: 'UNKNOWN_KEY',
  SECRET_LEAK: 'SECRET_LEAK',
  MUTABLE_IMAGE_REFERENCE: 'MUTABLE_IMAGE_REFERENCE',
  INVALID_IMAGE_DIGEST: 'INVALID_IMAGE_DIGEST',
  INVALID_CHANNEL: 'INVALID_CHANNEL',
  INVALID_OVERLAY: 'INVALID_OVERLAY',
} as const);

const WORKLOAD_ERROR_CODE_SET: ReadonlySet<string> = new Set(Object.values(WORKLOAD_ERROR_CODE));

/** Machine-readable error codes emitted by `WorkloadSpec` validation and policy checks. */
export type WorkloadErrorCode = (typeof WORKLOAD_ERROR_CODE)[keyof typeof WORKLOAD_ERROR_CODE];

/** Runtime type guard for `WorkloadErrorCode`. */
export const isWorkloadErrorCode = (value: unknown): value is WorkloadErrorCode =>
  typeof value === 'string' && WORKLOAD_ERROR_CODE_SET.has(value);

/** Descriptor metadata for a `WorkloadErrorCode` entry. */
export interface WorkloadErrorDescriptor {
  readonly code: WorkloadErrorCode;
  readonly message: string;
}

/** Exhaustive frozen descriptor registry for `WorkloadErrorCode`. */
export const WORKLOAD_ERROR_REGISTRY: Readonly<
  Record<WorkloadErrorCode, WorkloadErrorDescriptor>
> = Object.freeze({
  INVALID_SCHEMA: Object.freeze({
    code: 'INVALID_SCHEMA',
    message: 'WorkloadSpec does not conform to the required schema.',
  }),
  UNKNOWN_KEY: Object.freeze({
    code: 'UNKNOWN_KEY',
    message: 'WorkloadSpec contains an unrecognized property key.',
  }),
  SECRET_LEAK: Object.freeze({
    code: 'SECRET_LEAK',
    message: 'WorkloadSpec environment or config contains a forbidden secret-like value.',
  }),
  MUTABLE_IMAGE_REFERENCE: Object.freeze({
    code: 'MUTABLE_IMAGE_REFERENCE',
    message: 'Container image reference must be pinned by immutable SHA-256 digest.',
  }),
  INVALID_IMAGE_DIGEST: Object.freeze({
    code: 'INVALID_IMAGE_DIGEST',
    message: 'Container image digest is malformed.',
  }),
  INVALID_CHANNEL: Object.freeze({
    code: 'INVALID_CHANNEL',
    message: 'Workload release channel is invalid or undeclared.',
  }),
  INVALID_OVERLAY: Object.freeze({
    code: 'INVALID_OVERLAY',
    message: 'Workload release-channel overlay is invalid.',
  }),
});
