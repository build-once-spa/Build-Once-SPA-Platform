import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DEFAULT_TIMEOUT_SECONDS } from '@build-once-spa/contracts/governance';
import { serializeManifestBundleYaml } from '../compiler/canonicalSerialize.ts';
import { compileK8sManifests } from '../compiler/compileManifests.ts';
import { buildEphemeralPrNamespaceBundle } from '../preview/prNamespace.ts';
import type { WorkloadSpec } from '../types.ts';
import { DEFAULT_K8S_CONTAINER_PORT, WORKLOAD_SERVICE_PROTOCOL } from '../workloadEnums.ts';
import { WORKLOAD_SPEC_API_VERSION } from '../workloadSchema.ts';
import type { EmittedFixtureBundle, FixtureWorkloadOptions, WrittenFixtureFiles } from './types.ts';

const DEFAULT_CI_DIGEST = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const DEFAULT_CI_IMAGE = `ghcr.io/build-once-spa/ci-smoke-web@sha256:${DEFAULT_CI_DIGEST}`;
const DEFAULT_CI_NOW = '2026-01-01T00:00:00.000Z';

/** Builds a deterministic `WorkloadSpec` suitable for CI schema validation and `kind` E2E tests. */
export const createCiSmokeWorkloadSpec = (options: FixtureWorkloadOptions = {}): WorkloadSpec => {
  const workloadName = options.workloadName ?? 'ci-smoke-web';
  const namespace = options.namespace ?? 'ci-smoke';

  return {
    apiVersion: WORKLOAD_SPEC_API_VERSION,
    metadata: {
      name: workloadName,
      namespace,
      labels: { 'app.kubernetes.io/part-of': 'build-once-spa-ci' },
    },
    containers: {
      web: {
        image: options.image ?? DEFAULT_CI_IMAGE,
        variables: { LOG_LEVEL: 'info', PORT: String(DEFAULT_K8S_CONTAINER_PORT) },
        resources: {
          requests: { cpu: '50m', memory: '64Mi' },
          limits: { cpu: '250m', memory: '256Mi' },
        },
        livenessProbe: { path: '/healthz', port: DEFAULT_K8S_CONTAINER_PORT, periodSeconds: 10 },
        readinessProbe: { path: '/readyz', port: DEFAULT_K8S_CONTAINER_PORT, periodSeconds: 5 },
      },
    },
    service: {
      ports: {
        http: {
          port: 80,
          targetPort: DEFAULT_K8S_CONTAINER_PORT,
          protocol: WORKLOAD_SERVICE_PROTOCOL.TCP,
        }
      },
    },
    route: {
      host: options.host ?? 'ci-smoke.localtest.me',
      pathPrefix: '/',
      tls: false,
      canaryWeight: 100,
    },
    autoscaling: { minReplicas: 1, maxReplicas: 3, targetCpuUtilization: 80 },
    rollout: { maxSurge: '25%', maxUnavailable: 0 },
  };
};

/** Emits deterministic YAML fixtures for core K8s, Gateway API `HTTPRoute`, and ephemeral PR namespaces. */
export const emitCiManifestFixtures = (options: FixtureWorkloadOptions = {}): EmittedFixtureBundle => {
  const prBundle = buildEphemeralPrNamespaceBundle({
    prNumber: options.prNumber ?? 561,
    slug: options.slug ?? 'ci-e2e',
    ttlSeconds: options.ttlSeconds ?? DEFAULT_TIMEOUT_SECONDS,
    now: options.now ?? DEFAULT_CI_NOW,
  });

  const targetNamespace = options.namespace ?? prBundle.namespaceName;
  const spec = createCiSmokeWorkloadSpec({ ...options, namespace: targetNamespace });

  const compiled = compileK8sManifests(spec, {
    channel: 'staging',
    environment: 'ci',
    includeNamespace: false,
    gatewayName: options.gatewayName ?? 'shared-gateway',
    gatewayNamespace: options.gatewayNamespace ?? 'gateway-system',
  });

  const combinedResources = [...prBundle.resources, ...compiled.resources];
  const workloadManifestsYaml = compiled.yaml;
  const prNamespaceYaml = serializeManifestBundleYaml(prBundle.resources);
  const combinedYaml = serializeManifestBundleYaml(combinedResources);

  return {
    workloadManifestsYaml,
    prNamespaceYaml,
    combinedYaml,
    resourceCount: combinedResources.length,
    kinds: combinedResources.map((resource) => resource.kind),
    workloadName: compiled.workloadName,
    namespace: targetNamespace,
    prNamespaceName: prBundle.namespaceName,
  };
};

/** Writes deterministic CI manifest fixture bundles (`combined.yaml`, `workload.yaml`, `pr-namespace.yaml`). */
export const writeCiManifestFixtures = async (
  outDir: string,
  options: FixtureWorkloadOptions = {},
): Promise<WrittenFixtureFiles> => {
  const bundle = emitCiManifestFixtures(options);
  await mkdir(outDir, { recursive: true });

  const combinedPath = join(outDir, 'combined.yaml');
  const workloadPath = join(outDir, 'workload.yaml');
  const prNamespacePath = join(outDir, 'pr-namespace.yaml');

  await Promise.all([
    writeFile(combinedPath, bundle.combinedYaml, 'utf8'),
    writeFile(workloadPath, bundle.workloadManifestsYaml, 'utf8'),
    writeFile(prNamespacePath, bundle.prNamespaceYaml, 'utf8'),
  ]);

  return {
    combinedPath,
    workloadPath,
    prNamespacePath,
    bundle,
  };
};
