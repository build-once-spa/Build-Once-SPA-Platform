import { canonicalizeValue } from '../compiler/canonicalSerialize.ts';
import type { K8sManifestObject } from '../compiler/types.ts';
import { executeSsaApply } from '../ssa/ssaExecutor.ts';
import { K8S_CORE_API_VERSION } from '../workloadEnums.ts';
import { WORKLOAD_ERROR_CODE } from '../workloadErrorCode.ts';
import { isPlainRecord, isValidDnsLabel } from '../validatePrimitives.ts';
import { WorkloadSpecError } from '../workloadSchema.ts';
import type {
  EphemeralPrNamespaceBundle,
  EphemeralPrNamespaceOptions,
  ProvisionEphemeralPrNamespaceOptions,
  ProvisionEphemeralPrNamespaceResult,
} from './types.ts';

/** Canonical labels, annotations, and TTL bounds for ephemeral PR namespaces. */
export const PR_NAMESPACE_METADATA = {
  expiresAtAnnotation: 'build-once-spa.dev/expires-at',
  prNumberAnnotation: 'build-once-spa.dev/pr-number',
  previewLabel: 'build-once-spa.dev/preview',
  managedByLabel: 'build-once-spa-k8s-paas',
  defaultTtlSeconds: 86_400,
  minTtlSeconds: 60,
  maxTtlSeconds: 2_592_000,
} as const;

const sanitizeSlug = (rawSlug: string | undefined): string =>
  (rawSlug ?? 'preview').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-') || 'preview';

/** Formats a deterministic, DNS-1123-compliant `pr-<number>-<slug>` namespace name. */
export const formatPrNamespaceName = (prNumber: number, slug?: string): string => {
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, `prNumber must be a positive integer (received ${String(prNumber)}).`);
  }

  const prefix = `pr-${prNumber}-`;
  const maxSlugLength = 63 - prefix.length;
  if (maxSlugLength < 1) throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, `prNumber ${prNumber} exceeds DNS label length.`);

  const cleanSlug = sanitizeSlug(slug).slice(0, maxSlugLength).replace(/-+$/g, '') || 'p';
  const candidate = `${prefix}${cleanSlug}`;
  if (!isValidDnsLabel(candidate)) throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, `Derived namespace "${candidate}" is not a valid DNS label.`);
  return candidate;
};

const resolveExpiresAt = (ttlSeconds: number | undefined, now: Date | string | undefined): string => {
  const ttl = ttlSeconds ?? PR_NAMESPACE_METADATA.defaultTtlSeconds;
  if (!Number.isInteger(ttl) || ttl < PR_NAMESPACE_METADATA.minTtlSeconds || ttl > PR_NAMESPACE_METADATA.maxTtlSeconds) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, `ttlSeconds must be an integer between ${PR_NAMESPACE_METADATA.minTtlSeconds} and ${PR_NAMESPACE_METADATA.maxTtlSeconds}.`);
  }

  const baseDate = now instanceof Date ? now : now !== undefined ? new Date(now) : new Date();
  if (Number.isNaN(baseDate.getTime())) throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'Invalid `now` timestamp provided for PR namespace TTL.');
  return new Date(baseDate.getTime() + ttl * 1000).toISOString();
};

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
 * Builds an isolated `pr-<number>-<slug>` `Namespace` with restricted `PodSecurity` labels,
 * TTL metadata annotations, `ResourceQuota`, and `LimitRange` guardrails.
 */
export const buildEphemeralPrNamespaceBundle = (options: EphemeralPrNamespaceOptions): EphemeralPrNamespaceBundle => {
  const namespaceName = formatPrNamespaceName(options.prNumber, options.slug);
  const slug = namespaceName.slice(`pr-${options.prNumber}-`.length);
  const expiresAt = resolveExpiresAt(options.ttlSeconds, options.now);

  const namespace = canonicalizeManifest({
    apiVersion: K8S_CORE_API_VERSION,
    kind: 'Namespace',
    metadata: {
      name: namespaceName,
      labels: {
        ...options.labels,
        'app.kubernetes.io/managed-by': PR_NAMESPACE_METADATA.managedByLabel,
        [PR_NAMESPACE_METADATA.previewLabel]: 'true',
        'pod-security.kubernetes.io/enforce': 'restricted',
        'pod-security.kubernetes.io/enforce-version': 'latest',
        'pod-security.kubernetes.io/audit': 'restricted',
        'pod-security.kubernetes.io/audit-version': 'latest',
        'pod-security.kubernetes.io/warn': 'restricted',
        'pod-security.kubernetes.io/warn-version': 'latest',
      },
      annotations: {
        ...options.annotations,
        [PR_NAMESPACE_METADATA.expiresAtAnnotation]: expiresAt,
        [PR_NAMESPACE_METADATA.prNumberAnnotation]: String(options.prNumber),
      },
    },
  });

  const q = options.quota ?? {};
  const resourceQuota = canonicalizeManifest({
    apiVersion: K8S_CORE_API_VERSION,
    kind: 'ResourceQuota',
    metadata: {
      name: 'pr-preview-quota',
      namespace: namespaceName,
      labels: { 'app.kubernetes.io/managed-by': PR_NAMESPACE_METADATA.managedByLabel, [PR_NAMESPACE_METADATA.previewLabel]: 'true' },
    },
    spec: {
      hard: {
        'requests.cpu': q.cpuRequests ?? '2',
        'requests.memory': q.memoryRequests ?? '2Gi',
        'limits.cpu': q.cpuLimits ?? '4',
        'limits.memory': q.memoryLimits ?? '4Gi',
        pods: String(q.pods ?? 20),
        services: String(q.services ?? 10),
        persistentvolumeclaims: String(q.persistentVolumeClaims ?? 4),
      },
    },
  });

  const lr = options.limitRange ?? {};
  const limitRange = canonicalizeManifest({
    apiVersion: K8S_CORE_API_VERSION,
    kind: 'LimitRange',
    metadata: {
      name: 'pr-preview-limits',
      namespace: namespaceName,
      labels: { 'app.kubernetes.io/managed-by': PR_NAMESPACE_METADATA.managedByLabel, [PR_NAMESPACE_METADATA.previewLabel]: 'true' },
    },
    spec: {
      limits: [{
        type: 'Container',
        defaultRequest: { cpu: lr.defaultCpuRequest ?? '100m', memory: lr.defaultMemoryRequest ?? '128Mi' },
        default: { cpu: lr.defaultCpuLimit ?? '500m', memory: lr.defaultMemoryLimit ?? '512Mi' },
        max: { cpu: lr.maxCpu ?? '2', memory: lr.maxMemory ?? '2Gi' },
      }],
    },
  });

  return {
    namespaceName,
    prNumber: options.prNumber,
    slug,
    expiresAt,
    namespace,
    resourceQuota,
    limitRange,
    resources: [namespace, resourceQuota, limitRange],
  };
};

/** Provisions an ephemeral PR namespace bundle via Kubernetes Server-Side Apply (SSA). */
export const provisionEphemeralPrNamespace = async (
  options: ProvisionEphemeralPrNamespaceOptions,
): Promise<ProvisionEphemeralPrNamespaceResult> => {
  const bundle = buildEphemeralPrNamespaceBundle(options);
  const ssaReport = await executeSsaApply(bundle.resources, {
    client: options.client,
    ...(options.dryRun !== undefined ? { dryRun: options.dryRun } : {}),
    ...(options.force !== undefined ? { force: options.force } : {}),
    ...(options.fieldManager !== undefined ? { fieldManager: options.fieldManager } : {}),
  });
  return { bundle, ssaReport };
};
