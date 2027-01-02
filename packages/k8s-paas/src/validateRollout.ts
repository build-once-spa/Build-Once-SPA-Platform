import type { WorkloadDiagnostic, WorkloadPreviewSpec, WorkloadRolloutSpec } from './types.ts';
import { WORKLOAD_ERROR_CODE } from './workloadErrorCode.ts';
import { isPlainRecord } from './validatePrimitives.ts';

/** Validates `WorkloadSpec.rollout` rolling-update and canary-weight bounds. */
export const validateRollout = (raw: unknown, errors: WorkloadDiagnostic[]): WorkloadRolloutSpec | undefined => {
  if (raw === undefined) return undefined;

  if (!isPlainRecord(raw) || raw['maxSurge'] === undefined || raw['maxUnavailable'] === undefined) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'rollout',
      message: '"rollout" requires maxSurge and maxUnavailable.',
    });
    return undefined;
  }

  const maxSurge = raw['maxSurge'];
  const maxUnavailable = raw['maxUnavailable'];

  if (
    (typeof maxSurge !== 'string' && typeof maxSurge !== 'number') ||
    (typeof maxUnavailable !== 'string' && typeof maxUnavailable !== 'number')
  ) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'rollout',
      message: 'maxSurge and maxUnavailable must be string or number.',
    });
    return undefined;
  }

  return {
    maxSurge,
    maxUnavailable,
    ...(typeof raw['canaryWeight'] === 'number' ? { canaryWeight: raw['canaryWeight'] } : {}),
  };
};

/** Validates `WorkloadSpec.preview` ephemeral PR preview metadata. */
export const validatePreview = (raw: unknown, errors: WorkloadDiagnostic[]): WorkloadPreviewSpec | undefined => {
  if (raw === undefined) return undefined;

  if (!isPlainRecord(raw)) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'preview',
      message: '"preview" must be an object.',
    });
    return undefined;
  }

  return {
    ...(typeof raw['ttlSeconds'] === 'number' ? { ttlSeconds: raw['ttlSeconds'] } : {}),
    ...(typeof raw['robotsNoIndex'] === 'boolean' ? { robotsNoIndex: raw['robotsNoIndex'] } : {}),
  };
};
