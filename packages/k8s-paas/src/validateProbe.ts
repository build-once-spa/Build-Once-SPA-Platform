import type { WorkloadDiagnostic, WorkloadProbeSpec } from './types.ts';
import { WORKLOAD_ERROR_CODE } from './workloadErrorCode.ts';
import { isNonEmptyString, isPlainRecord } from './validatePrimitives.ts';

/** Validates a container liveness, readiness, or startup HTTP probe. */
export const validateProbe = (
  raw: unknown,
  path: string,
  errors: WorkloadDiagnostic[],
): WorkloadProbeSpec | undefined => {
  if (!isPlainRecord(raw)) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path,
      message: `"${path}" must be a probe object.`,
    });
    return undefined;
  }

  const probePath = raw['path'];
  const port = raw['port'];

  if (!isNonEmptyString(probePath) || !probePath.startsWith('/')) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: `${path}.path`,
      message: `"${path}.path" must start with "/".`,
    });
    return undefined;
  }

  if (typeof port !== 'number' || !Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: `${path}.port`,
      message: `"${path}.port" must be 1..65535.`,
    });
    return undefined;
  }

  return {
    path: probePath,
    port,
    ...(typeof raw['periodSeconds'] === 'number' ? { periodSeconds: raw['periodSeconds'] } : {}),
    ...(typeof raw['timeoutSeconds'] === 'number' ? { timeoutSeconds: raw['timeoutSeconds'] } : {}),
    ...(typeof raw['failureThreshold'] === 'number' ? { failureThreshold: raw['failureThreshold'] } : {}),
    ...(typeof raw['initialDelaySeconds'] === 'number' ? { initialDelaySeconds: raw['initialDelaySeconds'] } : {}),
  };
};
