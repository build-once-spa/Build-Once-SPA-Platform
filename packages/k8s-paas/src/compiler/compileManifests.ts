import type { ResolvedWorkloadOverlay } from '../channelOverlay.ts';
import type { WorkloadSpec } from '../types.ts';
import { isPlainRecord } from '../validatePrimitives.ts';
import { canonicalizeValue, serializeManifestBundleYaml, toCanonicalJson } from './canonicalSerialize.ts';
import { buildNamespaceManifest, resolveCompileContext } from './compileContext.ts';
import { buildHpaManifest, buildNetworkPolicyManifest, buildPdbManifest } from './compileResilienceSecurity.ts';
import { buildHttpRouteManifest, buildServiceManifest } from './compileTrafficResources.ts';
import { buildDeploymentManifest } from './compileWorkloadCore.ts';
import type { CompileK8sManifestsOptions, CompiledK8sManifests, K8sManifestObject } from './types.ts';

const canonicalizeManifest = (resource: K8sManifestObject): K8sManifestObject => {
  const canonical = canonicalizeValue(resource);
  return {
    ...(isPlainRecord(canonical) ? canonical : {}),
    apiVersion: resource.apiVersion,
    kind: resource.kind,
    metadata: resource.metadata,
  };
};

/**
 * Pure TypeScript, deterministic Kubernetes manifest compiler.
 * Transforms a validated (or overlay-resolved) `WorkloadSpec` into sorted, byte-identical
 * L3 Kubernetes manifests (`Namespace`, `Deployment`, `Service`, `HTTPRoute`, `HPA`, `PDB`, `NetworkPolicy`)
 * with zero timestamps, random UUIDs, or cluster queries.
 */
export const compileK8sManifests = (
  input: WorkloadSpec | ResolvedWorkloadOverlay,
  options: CompileK8sManifestsOptions = {},
): CompiledK8sManifests => {
  const ctx = resolveCompileContext(input, options);

  const candidates: (K8sManifestObject | undefined)[] = [
    ctx.includeNamespace ? buildNamespaceManifest(ctx) : undefined,
    buildDeploymentManifest(ctx),
    buildServiceManifest(ctx),
    buildHttpRouteManifest(ctx),
    buildHpaManifest(ctx),
    buildPdbManifest(ctx),
    buildNetworkPolicyManifest(ctx),
  ];

  const resources = candidates
    .filter((item): item is K8sManifestObject => item !== undefined)
    .map((item) => canonicalizeManifest(item));

  const byKind: Record<string, K8sManifestObject[]> = {};
  for (const resource of resources) {
    const existing = byKind[resource.kind];
    if (existing) {
      existing.push(resource);
    } else {
      byKind[resource.kind] = [resource];
    }
  }

  return {
    apiVersion: ctx.spec.apiVersion,
    workloadName: ctx.workloadName,
    namespace: ctx.namespace,
    channel: ctx.channel,
    environment: ctx.environment,
    resources,
    byKind,
    yaml: serializeManifestBundleYaml(resources),
    json: toCanonicalJson(resources),
  };
};
