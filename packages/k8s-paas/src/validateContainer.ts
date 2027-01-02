import type { WorkloadContainerSpec, WorkloadDiagnostic } from './types.ts';
import { WORKLOAD_ERROR_CODE } from './workloadErrorCode.ts';
import {
  isNonEmptyString,
  isPlainRecord,
  isValidDnsLabel,
  validateStringMap,
} from './validatePrimitives.ts';
import { validateProbe } from './validateProbe.ts';

/** Validates a single `WorkloadSpec.containers[name]` entry against compute, probe, and secret-leak rules. */
const validateContainer = (
  name: string,
  raw: unknown,
  errors: WorkloadDiagnostic[],
): WorkloadContainerSpec | undefined => {
  const path = `containers.${name}`;

  if (!isPlainRecord(raw) || !isNonEmptyString(raw['image'])) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: `${path}.image`,
      message: `Container "${name}" requires a non-empty "image".`,
    });
    return undefined;
  }

  const res = raw['resources'];
  if (!isPlainRecord(res) || !isPlainRecord(res['requests']) || !isPlainRecord(res['limits'])) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: `${path}.resources`,
      message: `Container "${name}" requires bounded requests and limits.`,
    });
    return undefined;
  }

  const req = res['requests'];
  const lim = res['limits'];

  if (!isNonEmptyString(req['cpu']) || !isNonEmptyString(req['memory']) || !isNonEmptyString(lim['cpu']) || !isNonEmptyString(lim['memory'])) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: `${path}.resources`,
      message: `Container "${name}" requires cpu and memory in requests & limits.`,
    });
    return undefined;
  }

  const livenessProbe = validateProbe(raw['livenessProbe'], `${path}.livenessProbe`, errors);
  const readinessProbe = validateProbe(raw['readinessProbe'], `${path}.readinessProbe`, errors);
  const startupProbe = raw['startupProbe'] !== undefined ? validateProbe(raw['startupProbe'], `${path}.startupProbe`, errors) : undefined;
  const variables = validateStringMap(raw['variables'], `${path}.variables`, errors, true);

  if (!livenessProbe || !readinessProbe) return undefined;

  return {
    image: raw['image'],
    resources: {
      requests: { cpu: req['cpu'], memory: req['memory'] },
      limits: { cpu: lim['cpu'], memory: lim['memory'] },
    },
    livenessProbe,
    readinessProbe,
    ...(startupProbe ? { startupProbe } : {}),
    ...(variables ? { variables } : {}),
  };
};

/** Validates the non-empty `WorkloadSpec.containers` map. */
export const validateContainersMap = (
  rawContainers: unknown,
  errors: WorkloadDiagnostic[],
): Readonly<Record<string, WorkloadContainerSpec>> => {
  const containers: Record<string, WorkloadContainerSpec> = {};

  if (!isPlainRecord(rawContainers) || Object.keys(rawContainers).length === 0) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'containers',
      message: '"containers" must be a non-empty object.',
    });
    return containers;
  }

  for (const key of Object.keys(rawContainers).sort()) {
    if (!isValidDnsLabel(key)) {
      errors.push({
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: `containers.${key}`,
        message: `Container name "${key}" must be a DNS label.`,
      });
      continue;
    }

    const validated = validateContainer(key, rawContainers[key], errors);
    if (validated) containers[key] = validated;
  }

  return containers;
};
