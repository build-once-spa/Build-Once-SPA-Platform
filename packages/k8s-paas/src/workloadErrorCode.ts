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
