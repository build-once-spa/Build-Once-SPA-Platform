import { evaluateWorkloadOciDigests } from './ociDigestPolicy.ts';
import type { ContainerWorkloadPort } from './ports.ts';
import type {
  WorkloadDiagnostic,
  WorkloadSpec,
  WorkloadValidationOptions,
  WorkloadValidationResult,
} from './types.ts';
import { WORKLOAD_ERROR_CODE } from './workloadErrorCode.ts';
import { validateContainersMap } from './validateContainer.ts';
import { isPlainRecord, isValidDnsLabel, validateStringMap } from './validatePrimitives.ts';
import { validatePreview, validateRollout } from './validateRollout.ts';
import {
  validateAutoscaling,
  validateResources,
  validateRoute,
  validateService,
} from './validateSections.ts';
import { WORKLOAD_SPEC_API_VERSION, WorkloadSpecError } from './workloadSchema.ts';

const ALLOWED_TOP_LEVEL_KEYS = new Set([
  'apiVersion', 'metadata', 'containers', 'service', 'resources',
  'variables', 'route', 'autoscaling', 'rollout', 'preview',
]);

/** Projects a validated `WorkloadSpec` into the cloud-agnostic `ContainerWorkloadPort` contract. */
export const toContainerWorkloadPort = (spec: WorkloadSpec): ContainerWorkloadPort => {
  const firstKey = Object.keys(spec.containers).sort()[0];
  const primary = firstKey ? spec.containers[firstKey] : undefined;
  if (!primary) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'WorkloadSpec must declare at least one container.');
  }

  const ports = spec.service
    ? Object.values(spec.service.ports).map((p) => p.port)
    : [primary.readinessProbe.port];

  return {
    workloadName: spec.metadata.name,
    imageDigest: primary.image,
    ports,
    compute: primary.resources,
    probes: {
      liveness: primary.livenessProbe,
      readiness: primary.readinessProbe,
      ...(primary.startupProbe ? { startup: primary.startupProbe } : {}),
    },
    ...(spec.route ? { ingress: spec.route } : {}),
    ...(spec.autoscaling ? { autoscaling: spec.autoscaling } : {}),
    ...(spec.rollout ? { rollout: spec.rollout } : {}),
    ...(spec.preview ? { preview: spec.preview } : {}),
  };
};

/** Validates an untrusted `WorkloadSpec` payload and optionally enforces OCI digest policy for `channel`. */
export const validateWorkloadSpec = (
  raw: unknown,
  options: WorkloadValidationOptions = {},
): WorkloadValidationResult => {
  const errors: WorkloadDiagnostic[] = [];
  if (!isPlainRecord(raw)) {
    return {
      valid: false, errors: [{
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: '$',
        message: 'WorkloadSpec must be a JSON object.',
      }]
    };
  }

  for (const key of Object.keys(raw)) {
    if (!ALLOWED_TOP_LEVEL_KEYS.has(key)) {
      errors.push({
        code: WORKLOAD_ERROR_CODE.UNKNOWN_KEY,
        path: key,
        message: `Unknown top-level key "${key}" in WorkloadSpec.`,
      });
    }
  }

  if (raw['apiVersion'] !== WORKLOAD_SPEC_API_VERSION) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'apiVersion',
      message: `apiVersion must be "${WORKLOAD_SPEC_API_VERSION}".`,
    });
  }

  const rawMeta = raw['metadata'];
  const metaName = isPlainRecord(rawMeta) ? rawMeta['name'] : undefined;
  if (!isPlainRecord(rawMeta) || !isValidDnsLabel(metaName)) {
    errors.push({
      code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      path: 'metadata.name',
      message: '"metadata.name" must be a valid DNS label.',
    });
  }

  const containers = validateContainersMap(raw['containers'], errors);
  const service = validateService(raw['service'], errors);
  const resources = validateResources(raw['resources'], errors);
  const variables = validateStringMap(raw['variables'], 'variables', errors, true);

  const route = validateRoute(raw['route'], errors);
  const autoscaling = validateAutoscaling(raw['autoscaling'], errors);
  const rollout = validateRollout(raw['rollout'], errors);
  const preview = validatePreview(raw['preview'], errors);

  if (errors.length > 0 || !isPlainRecord(rawMeta) || !isValidDnsLabel(metaName)) {
    return { valid: false, errors };
  }

  const labels = validateStringMap(rawMeta['labels'], 'metadata.labels', errors, false);
  const annotations = validateStringMap(rawMeta['annotations'], 'metadata.annotations', errors, false);
  if (errors.length > 0) return { valid: false, errors };

  const spec: WorkloadSpec = {
    apiVersion: WORKLOAD_SPEC_API_VERSION,
    metadata: {
      name: metaName,
      ...(isValidDnsLabel(rawMeta['namespace']) ? { namespace: rawMeta['namespace'] } : {}),
      ...(labels ? { labels } : {}),
      ...(annotations ? { annotations } : {}),
    },
    containers,
    ...(service ? { service } : {}),
    ...(resources ? { resources } : {}),
    ...(variables ? { variables } : {}),
    ...(route ? { route } : {}),
    ...(autoscaling ? { autoscaling } : {}),
    ...(rollout ? { rollout } : {}),
    ...(preview ? { preview } : {}),
  };

  if (options.channel !== undefined) {
    const digestErrors = evaluateWorkloadOciDigests(spec, options.channel, options.allowMutableInLocal ?? true);
    if (digestErrors.length > 0) return { valid: false, errors: digestErrors };
  }

  return {
    valid: true,
    spec,
    port: toContainerWorkloadPort(spec),
    errors: [],
  };
};

/** Validates `raw` and returns a typed `WorkloadSpec`, throwing `WorkloadSpecError` on failure. */
export const assertValidWorkloadSpec = (
  raw: unknown,
  options: WorkloadValidationOptions = {},
): WorkloadSpec => {
  const result = validateWorkloadSpec(raw, options);
  if (!result.valid || !result.spec) {
    const first = result.errors[0];
    throw new WorkloadSpecError(first?.code ?? WORKLOAD_ERROR_CODE.INVALID_SCHEMA, first?.message ?? 'Invalid WorkloadSpec.', result.errors);
  }
  return result.spec;
};
