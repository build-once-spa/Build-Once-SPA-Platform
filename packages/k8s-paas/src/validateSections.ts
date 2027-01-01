import type {
  WorkloadAutoscalingSpec,
  WorkloadDiagnostic,
  WorkloadResourceClaimMap,
  WorkloadResourceClaimSpec,
  WorkloadRouteSpec,
  WorkloadServicePortSpec,
  WorkloadServiceSpec,
} from './types.ts';
import { isWorkloadServiceProtocol } from './workloadEnums.ts';
import { WORKLOAD_ERROR_CODE } from './workloadErrorCode.ts';
import { isNonEmptyString, isPlainRecord } from './validatePrimitives.ts';

/** Validates `WorkloadSpec.service` port declarations. */
export const validateService = (raw: unknown, errors: WorkloadDiagnostic[]): WorkloadServiceSpec | undefined => {
  if (raw === undefined) return undefined;

  if (!isPlainRecord(raw) || !isPlainRecord(raw['ports'])) {
    errors.push({ code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA, path: 'service.ports', message: '"service.ports" must be an object.' });
    return undefined;
  }

  const rawPorts = raw['ports'];
  const ports: Record<string, WorkloadServicePortSpec> = {};

  for (const key of Object.keys(rawPorts).sort()) {
    const entry = rawPorts[key];

    if (!isPlainRecord(entry) || typeof entry['port'] !== 'number' || entry['port'] < 1 || entry['port'] > 65535) {
      errors.push({ code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA, path: `service.ports.${key}`, message: `Invalid port "${key}".` });
      continue;
    }

    const proto = entry['protocol'];
    if (proto !== undefined && !isWorkloadServiceProtocol(proto)) {
      errors.push({ code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA, path: `service.ports.${key}.protocol`, message: 'Protocol must be TCP or UDP.' });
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
    errors.push({ code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA, path: 'resources', message: '"resources" must be an object.' });
    return undefined;
  }

  const out: Record<string, WorkloadResourceClaimSpec> = {};

  for (const key of Object.keys(raw).sort()) {
    const entry = raw[key];

    if (!isPlainRecord(entry) || !isNonEmptyString(entry['type'])) {
      errors.push({ code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA, path: `resources.${key}.type`, message: `Resource "${key}" requires "type".` });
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

/** Validates `WorkloadSpec.route` HTTP(S) ingress configuration. */
export const validateRoute = (raw: unknown, errors: WorkloadDiagnostic[]): WorkloadRouteSpec | undefined => {
  if (raw === undefined) return undefined;

  if (!isPlainRecord(raw) || !isNonEmptyString(raw['host']) || !isNonEmptyString(raw['pathPrefix'])) {
    errors.push({ code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA, path: 'route', message: '"route" requires non-empty "host" and "pathPrefix".' });
    return undefined;
  }

  if (!raw['pathPrefix'].startsWith('/')) {
    errors.push({ code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA, path: 'route.pathPrefix', message: '"route.pathPrefix" must start with "/".' });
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
    errors.push({ code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA, path: 'autoscaling', message: '"autoscaling" must be an object.' });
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
