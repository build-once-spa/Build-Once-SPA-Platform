import type {
  WorkloadDiagnostic,
  WorkloadResourceClaimMap,
  WorkloadResourceClaimSpec,
  WorkloadServicePortSpec,
  WorkloadServiceSpec,
} from './types.ts';
import { isWorkloadServiceProtocol } from './workloadEnums.ts';
import { WORKLOAD_ERROR_CODE } from './workloadErrorCode.ts';
import { isNonEmptyString, isPlainRecord } from './validatePrimitives.ts';

export { validateAutoscaling, validateRoute } from './validation/validateTrafficSections.ts';

/** Validates `WorkloadSpec.service` port declarations. */
export const validateService = (raw: unknown, errors: WorkloadDiagnostic[]): WorkloadServiceSpec | undefined => {
  if (raw === undefined) return undefined;

  if (!isPlainRecord(raw) || !isPlainRecord(raw['ports'])) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'service.ports',
      message: '"service.ports" must be an object.',
    });
    return undefined;
  }

  const rawPorts = raw['ports'];
  const ports: Record<string, WorkloadServicePortSpec> = {};

  for (const key of Object.keys(rawPorts).sort()) {
    const entry = rawPorts[key];

    if (!isPlainRecord(entry) || typeof entry['port'] !== 'number' || entry['port'] < 1 || entry['port'] > 65535) {
      errors.push({
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: `service.ports.${key}`,
        message: `Invalid port "${key}".`,
      });
      continue;
    }

    const proto = entry['protocol'];

    if (proto !== undefined && !isWorkloadServiceProtocol(proto)) {
      errors.push({
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: `service.ports.${key}.protocol`,
        message: 'Protocol must be TCP or UDP.',
      });
      continue;
    }

    ports[key] = {
      port: entry['port'],
      ...(typeof entry['targetPort'] === 'number' ? { targetPort: entry['targetPort'] } : {}),
      ...(proto !== undefined ? { protocol: proto } : {}),
    };
  }

  return { ports };
};

/** Validates `WorkloadSpec.resources` stateful dependency claims. */
export const validateResources = (
  raw: unknown,
  errors: WorkloadDiagnostic[],
): WorkloadResourceClaimMap | undefined => {
  if (raw === undefined) return undefined;

  if (!isPlainRecord(raw)) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'resources',
      message: '"resources" must be an object.',
    });
    return undefined;
  }

  const out: Record<string, WorkloadResourceClaimSpec> = {};

  for (const key of Object.keys(raw).sort()) {
    const entry = raw[key];

    if (!isPlainRecord(entry) || !isNonEmptyString(entry['type'])) {
      errors.push({
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: `resources.${key}.type`,
        message: `Resource "${key}" requires "type".`,
      });
      continue;
    }

    out[key] = {
      type: entry['type'],
      ...(isNonEmptyString(entry['class']) ? { class: entry['class'] } : {}),
      ...(isNonEmptyString(entry['id']) ? { id: entry['id'] } : {}),
    };
  }

  return out;
};
