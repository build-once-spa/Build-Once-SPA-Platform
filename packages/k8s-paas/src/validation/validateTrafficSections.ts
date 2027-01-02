import type {
  WorkloadAutoscalingSpec,
  WorkloadDiagnostic,
  WorkloadRouteSpec,
} from '../types.ts';
import { WORKLOAD_ERROR_CODE } from '../workloadErrorCode.ts';
import { isNonEmptyString, isPlainRecord } from '../validatePrimitives.ts';

/** Validates `WorkloadSpec.route` HTTP(S) ingress configuration. */
export const validateRoute = (raw: unknown, errors: WorkloadDiagnostic[]): WorkloadRouteSpec | undefined => {
  if (raw === undefined) return undefined;

  if (!isPlainRecord(raw) || !isNonEmptyString(raw['host']) || !isNonEmptyString(raw['pathPrefix'])) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'route',
      message: '"route" requires non-empty "host" and "pathPrefix".',
    });
    return undefined;
  }

  if (!raw['pathPrefix'].startsWith('/')) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'route.pathPrefix',
      message: '"route.pathPrefix" must start with "/".',
    });
    return undefined;
  }

  return {
    host: raw['host'],
    pathPrefix: raw['pathPrefix'],
    ...(typeof raw['tls'] === 'boolean' ? { tls: raw['tls'] } : {}),
    ...(typeof raw['splitCacheHeaders'] === 'boolean' ? { splitCacheHeaders: raw['splitCacheHeaders'] } : {}),
    ...(typeof raw['canaryWeight'] === 'number' ? { canaryWeight: raw['canaryWeight'] } : {}),
  };
};

/** Validates `WorkloadSpec.autoscaling` replica bounds and utilization targets. */
export const validateAutoscaling = (
  raw: unknown,
  errors: WorkloadDiagnostic[],
): WorkloadAutoscalingSpec | undefined => {
  if (raw === undefined) return undefined;

  if (!isPlainRecord(raw)) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'autoscaling',
      message: '"autoscaling" must be an object.',
    });
    return undefined;
  }

  const minReplicas = raw['minReplicas'];
  const maxReplicas = raw['maxReplicas'];

  if (
    typeof minReplicas !== 'number' || typeof maxReplicas !== 'number' ||
    !Number.isInteger(minReplicas) || !Number.isInteger(maxReplicas) ||
    minReplicas < 0 || maxReplicas < 1 || minReplicas > maxReplicas
  ) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'autoscaling',
      message: '"autoscaling" requires integer minReplicas >= 0, maxReplicas >= 1, and minReplicas <= maxReplicas.',
    });
    return undefined;
  }

  return {
    minReplicas,
    maxReplicas,
    ...(typeof raw['targetCpuUtilization'] === 'number' ? { targetCpuUtilization: raw['targetCpuUtilization'] } : {}),
    ...(typeof raw['targetMemoryUtilization'] === 'number' ? { targetMemoryUtilization: raw['targetMemoryUtilization'] } : {}),
    ...(typeof raw['targetRps'] === 'number' ? { targetRps: raw['targetRps'] } : {}),
  };
};
