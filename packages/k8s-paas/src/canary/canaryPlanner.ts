import type { ResolvedWorkloadOverlay } from '../channelOverlay.ts';
import { toCanonicalYaml } from '../compiler/canonicalSerialize.ts';
import { compileK8sManifests } from '../compiler/compileManifests.ts';
import type { K8sManifestObject } from '../compiler/types.ts';
import type { WorkloadSpec } from '../types.ts';
import { DEFAULT_K8S_CONTAINER_PORT } from '../workloadEnums.ts';
import { WORKLOAD_ERROR_CODE } from '../workloadErrorCode.ts';
import { isPlainRecord } from '../validatePrimitives.ts';
import { WorkloadSpecError } from '../workloadSchema.ts';
import { CANARY_GATE_KIND, validateCanarySteps, validateCanaryWeightPair } from './canaryValidation.ts';
import type {
  CanaryBackendRef,
  CanaryHealthGate,
  CanaryPlanOptions,
  CanaryWeightShiftPlan,
  CanaryWeightStep,
} from './types.ts';

/** Default progressive canary traffic percentages (`10/90 -> 50/50 -> 100/0`). */
export const DEFAULT_CANARY_WEIGHT_STEPS = Object.freeze([10, 50, 100] as const);

const DEFAULT_INTERMEDIATE_CHECKPOINTS: readonly CanaryHealthGate[] = Object.freeze([
  {
    kind: CANARY_GATE_KIND.HTTP_HEALTH,
    description: 'Verify canary readiness probes and HTTP 2xx health endpoint responses.',
    minSuccessSeconds: 60,
  },
  {
    kind: CANARY_GATE_KIND.ERROR_RATE,
    description: 'Ensure canary HTTP 5xx error rate remains below threshold before shifting more traffic.',
    maxErrorRatePercent: 1,
  },
]);

const DEFAULT_PROMOTION_CHECKPOINTS: readonly CanaryHealthGate[] = Object.freeze([
  {
    kind: CANARY_GATE_KIND.HTTP_HEALTH,
    description: 'Confirm full-traffic canary stability after 100/0 cutover.',
    minSuccessSeconds: 120,
  },
]);

const extractRouteDefaults = (baseRoute: K8sManifestObject): { host: string; pathPrefix: string; port: number } => {
  const baseSpec = isPlainRecord(baseRoute['spec']) ? baseRoute['spec'] : {};
  const host =
    Array.isArray(baseSpec['hostnames']) && typeof baseSpec['hostnames'][0] === 'string'
      ? baseSpec['hostnames'][0]
      : 'localhost';

  const rawRules = Array.isArray(baseSpec['rules']) && isPlainRecord(baseSpec['rules'][0]) ? baseSpec['rules'][0] : {};
  const rawMatches =
    Array.isArray(rawRules['matches']) && isPlainRecord(rawRules['matches'][0]) ? rawRules['matches'][0] : {};
  const pathPrefix =
    isPlainRecord(rawMatches['path']) && typeof rawMatches['path']['value'] === 'string'
      ? rawMatches['path']['value']
      : '/';

  const rawBackend =
    Array.isArray(rawRules['backendRefs']) && isPlainRecord(rawRules['backendRefs'][0])
      ? rawRules['backendRefs'][0]
      : {};
  const port = typeof rawBackend['port'] === 'number' ? rawBackend['port'] : DEFAULT_K8S_CONTAINER_PORT;

  return { host, pathPrefix, port };
};

const buildStepHttpRoute = (
  baseRoute: K8sManifestObject,
  backendRefs: readonly CanaryBackendRef[],
  stepIndex: number,
  totalSteps: number,
): K8sManifestObject => {
  const baseSpec = isPlainRecord(baseRoute['spec']) ? baseRoute['spec'] : {};
  const rawRules = Array.isArray(baseSpec['rules']) ? baseSpec['rules'] : [];
  const firstRule = isPlainRecord(rawRules[0]) ? rawRules[0] : {};

  return {
    ...baseRoute,
    metadata: {
      ...baseRoute.metadata,
      annotations: {
        ...(baseRoute.metadata.annotations ?? {}),
        'build-once-spa.io/canary-step': `${String(stepIndex + 1)}/${String(totalSteps)}`,
      },
    },
    spec: {
      ...baseSpec,
      rules: [{ ...firstRule, backendRefs }, ...rawRules.slice(1)],
    },
  };
};

/**
 * Generates a deterministic Gateway API `HTTPRoute` canary weight-shift progression plan
 * (default `10/90 -> 50/50 -> 100/0`) with health-gate checkpoints at each step.
 */
export const planCanaryWeightShift = (
  input: WorkloadSpec | ResolvedWorkloadOverlay,
  options: CanaryPlanOptions = {},
): CanaryWeightShiftPlan => {
  const compiled = compileK8sManifests(input, options.compileOptions);
  const baseRoute = compiled.byKind['HTTPRoute']?.[0];
  if (!baseRoute) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'Canary weight-shift planning requires spec.route to be defined.', [
      {
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: 'route',
        message: 'spec.route is required to emit HTTPRoute canary steps.',
      },
    ]);
  }

  const validatedSteps = validateCanarySteps(options.steps ?? DEFAULT_CANARY_WEIGHT_STEPS);
  const stableServiceName = options.stableServiceName ?? compiled.workloadName;
  const canaryServiceName = options.canaryServiceName ?? `${compiled.workloadName}-canary`;
  const { host, pathPrefix, port } = extractRouteDefaults(baseRoute);

  const steps: CanaryWeightStep[] = validatedSteps.map((canaryWeight, index) => {
    const pair = validateCanaryWeightPair(canaryWeight, 100 - canaryWeight);
    const backendRefs: readonly CanaryBackendRef[] = [
      {
        group: '',
        kind: 'Service',
        name: canaryServiceName,
        port,
        weight: pair.canaryWeight,
      },
      {
        group: '',
        kind: 'Service',
        name: stableServiceName,
        port,
        weight: pair.stableWeight,
      },
    ];

    const httpRoute = buildStepHttpRoute(baseRoute, backendRefs, index, validatedSteps.length);
    const isFinal = index === validatedSteps.length - 1;
    const checkpoints = options.checkpoints ?? (isFinal ? DEFAULT_PROMOTION_CHECKPOINTS : DEFAULT_INTERMEDIATE_CHECKPOINTS);

    return {
      stepIndex: index,
      label: `step-${String(index + 1)}-${String(pair.canaryWeight)}-${String(pair.stableWeight)}`,
      canaryWeight: pair.canaryWeight,
      stableWeight: pair.stableWeight,
      backendRefs,
      httpRoute,
      yaml: toCanonicalYaml(httpRoute),
      checkpoints,
    };
  });

  return {
    workloadName: compiled.workloadName,
    namespace: compiled.namespace,
    host,
    pathPrefix,
    totalSteps: steps.length,
    steps,
  };
};
