import {
  buildEphemeralPrNamespaceBundle,
  compileK8sManifests,
  executeSsaApply,
  reapExpiredPrNamespaces,
  type CompileK8sManifestsOptions,
  type CompiledK8sManifests,
  type EphemeralPrNamespaceBundle,
  type EphemeralPrNamespaceOptions,
  type K8sManifestObject,
  type K8sNamespaceReaperClient,
  type K8sSsaClient,
  type ReaperReport,
  type SsaExecutionReport,
  type WorkloadSpec,
} from '@build-once-spa/k8s-paas';

/** Options for planning a Kubernetes ephemeral PR preview environment (`#391`). */
export interface K8sPreviewEnvironmentPlanOptions extends EphemeralPrNamespaceOptions {
  readonly spec?: WorkloadSpec;
  readonly compileOptions?: CompileK8sManifestsOptions;
}

/** Deterministic plan combining PR namespace guardrails with optional compiled workload manifests. */
export interface K8sPreviewEnvironmentPlan {
  readonly namespaceName: string;
  readonly prNumber: number;
  readonly expiresAt: string;
  readonly bundle: EphemeralPrNamespaceBundle;
  readonly compiled?: CompiledK8sManifests;
  readonly resources: readonly K8sManifestObject[];
}

/** Options for provisioning an ephemeral PR preview environment via Kubernetes SSA. */
export interface ApplyK8sPreviewEnvironmentOptions extends K8sPreviewEnvironmentPlanOptions {
  readonly client: K8sSsaClient;
  readonly dryRun?: boolean;
  readonly force?: boolean;
  readonly fieldManager?: string;
}

/** Result returned by `applyK8sPreviewEnvironment`. */
export interface ApplyK8sPreviewEnvironmentResult {
  readonly plan: K8sPreviewEnvironmentPlan;
  readonly ssaReport: SsaExecutionReport;
}

/** Options for reaping expired Kubernetes ephemeral PR preview environments. */
export interface ReapK8sPreviewEnvironmentsOptions {
  readonly client: K8sNamespaceReaperClient;
  readonly now?: Date | string;
  readonly dryRun?: boolean;
  readonly prNumber?: number;
}

/**
 * Builds a deterministic Kubernetes ephemeral PR preview plan (`#391`):
 * `pr-<number>-<slug>` `Namespace` (restricted PodSecurity + TTL annotations), `ResourceQuota`, `LimitRange`,
 * and optional compiled `WorkloadSpec` manifests targeted at that namespace.
 */
export const buildK8sPreviewEnvironmentPlan = (
  options: K8sPreviewEnvironmentPlanOptions,
): K8sPreviewEnvironmentPlan => {
  const bundle = buildEphemeralPrNamespaceBundle(options);
  const compiled = options.spec
    ? compileK8sManifests(options.spec, {
        ...options.compileOptions,
        channel: options.compileOptions?.channel ?? `pr-${options.prNumber}`,
        environment: options.compileOptions?.environment ?? 'preview',
        namespace: bundle.namespaceName,
        includeNamespace: false,
      })
    : undefined;

  const resources = compiled ? [...bundle.resources, ...compiled.resources] : bundle.resources;

  return {
    namespaceName: bundle.namespaceName,
    prNumber: bundle.prNumber,
    expiresAt: bundle.expiresAt,
    bundle,
    ...(compiled ? { compiled } : {}),
    resources,
  };
};

/** Provisions an ephemeral PR preview environment using Kubernetes Server-Side Apply (SSA). */
export const applyK8sPreviewEnvironment = async (
  options: ApplyK8sPreviewEnvironmentOptions,
): Promise<ApplyK8sPreviewEnvironmentResult> => {
  const plan = buildK8sPreviewEnvironmentPlan(options);
  const ssaReport = await executeSsaApply(plan.resources, {
    client: options.client,
    ...(options.dryRun !== undefined ? { dryRun: options.dryRun } : {}),
    ...(options.force !== undefined ? { force: options.force } : {}),
    ...(options.fieldManager !== undefined ? { fieldManager: options.fieldManager } : {}),
  });
  return { plan, ssaReport };
};

/** Runs the idempotent TTL reaper against expired Kubernetes ephemeral PR preview namespaces. */
export const reapK8sPreviewEnvironments = async (
  options: ReapK8sPreviewEnvironmentsOptions,
): Promise<ReaperReport> => reapExpiredPrNamespaces(options);
