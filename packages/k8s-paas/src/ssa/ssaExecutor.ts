import type { CompiledK8sManifests, K8sManifestObject } from '../compiler/types.ts';
import { K8S_SSA_APPLY_STATUS, SSA_EXECUTION_PHASE } from './ssaEnums.ts';
import type {
  K8sSsaConflict,
  SsaExecutionPhase,
  SsaExecutionReport,
  SsaExecutorOptions,
  SsaResourceReport,
} from './types.ts';

/** Dedicated Kubernetes Server-Side Apply field manager for `@build-once-spa/k8s-paas`. */
export const K8S_SSA_FIELD_MANAGER = 'build-once-spa-k8s-paas' as const;

const KIND_APPLY_ORDER: Readonly<Record<string, number>> = {
  Namespace: 0,
  ResourceQuota: 1,
  LimitRange: 2,
  NetworkPolicy: 3,
  Service: 4,
  Deployment: 5,
  HTTPRoute: 6,
  HorizontalPodAutoscaler: 7,
  PodDisruptionBudget: 8,
};

const compareResources = (a: K8sManifestObject, b: K8sManifestObject): number => {
  const orderA = KIND_APPLY_ORDER[a.kind] ?? 99;
  const orderB = KIND_APPLY_ORDER[b.kind] ?? 99;
  if (orderA !== orderB) return orderA - orderB;

  const nsCmp = (a.metadata.namespace ?? '').localeCompare(b.metadata.namespace ?? '');
  if (nsCmp !== 0) return nsCmp;

  const kindCmp = a.kind.localeCompare(b.kind);
  return kindCmp !== 0 ? kindCmp : a.metadata.name.localeCompare(b.metadata.name);
};

const sortConflicts = (conflicts: readonly K8sSsaConflict[]): readonly K8sSsaConflict[] =>
  [...conflicts].sort((a, b) => {
    const k = a.kind.localeCompare(b.kind);
    if (k !== 0) return k;

    const ns = (a.namespace ?? '').localeCompare(b.namespace ?? '');
    if (ns !== 0) return ns;

    const n = a.name.localeCompare(b.name);
    if (n !== 0) return n;

    const f = a.field.localeCompare(b.field);
    return f !== 0 ? f : a.currentManager.localeCompare(b.currentManager);
  });

const runPhase = async (
  resources: readonly K8sManifestObject[],
  phase: SsaExecutionPhase,
  options: SsaExecutorOptions,
  fieldManager: string,
): Promise<readonly SsaResourceReport[]> => {
  const results: SsaResourceReport[] = [];
  for (const resource of resources) {
    const outcome = await options.client.apply({
      resource,
      fieldManager,
      dryRun: phase === SSA_EXECUTION_PHASE.DRY_RUN,
      force: options.force ?? false,
    });

    results.push({
      kind: resource.kind,
      name: resource.metadata.name,
      ...(resource.metadata.namespace ? { namespace: resource.metadata.namespace } : {}),
      phase,
      status: outcome.status,
      conflicts: sortConflicts(outcome.conflicts ?? []),
      ...(outcome.message !== undefined ? { message: outcome.message } : {}),
    });
  }
  return results;
};

const summarizeReport = (
  fieldManager: string,
  dryRunOnly: boolean,
  results: readonly SsaResourceReport[],
): SsaExecutionReport => {
  const allConflicts = sortConflicts(results.flatMap((r) => r.conflicts));
  const appliedCount = results.filter((r) => r.status === K8S_SSA_APPLY_STATUS.APPLIED).length;
  const unchangedCount = results.filter((r) => r.status === K8S_SSA_APPLY_STATUS.UNCHANGED).length;
  const conflictCount = results.filter((r) => r.status === K8S_SSA_APPLY_STATUS.CONFLICT).length;
  const errorCount = results.filter((r) => r.status === K8S_SSA_APPLY_STATUS.ERROR).length;

  return {
    fieldManager,
    dryRunOnly,
    ok: conflictCount === 0 && errorCount === 0,
    appliedCount,
    unchangedCount,
    conflictCount,
    errorCount,
    conflicts: allConflicts,
    results,
  };
};

/**
 * Executes Kubernetes Server-Side Apply (SSA) against compiled manifests using a dedicated
 * `fieldManager` (`build-once-spa-k8s-paas`), optional dry-run preflight, and deterministic conflict reporting.
 */
export const executeSsaApply = async (
  input: CompiledK8sManifests | readonly K8sManifestObject[],
  options: SsaExecutorOptions,
): Promise<SsaExecutionReport> => {
  const fieldManager = options.fieldManager?.trim() || K8S_SSA_FIELD_MANAGER;
  const rawResources = 'resources' in input ? input.resources : input;
  const resources = [...rawResources].sort(compareResources);
  const dryRunOnly = options.dryRun === true;
  const runPreflight = dryRunOnly || (options.dryRunPreflight ?? true);

  if (runPreflight) {
    const preflightResults = await runPhase(resources, SSA_EXECUTION_PHASE.DRY_RUN, options, fieldManager);
    const preflightReport = summarizeReport(fieldManager, dryRunOnly, preflightResults);
    if (dryRunOnly || !preflightReport.ok) {
      return preflightReport;
    }
  }

  const applyResults = await runPhase(resources, 'apply', options, fieldManager);
  return summarizeReport(fieldManager, false, applyResults);
};

/** Formats SSA conflicts into a deterministic, human-readable summary. */
export const formatSsaConflictSummary = (report: SsaExecutionReport): string => {
  if (report.conflicts.length === 0) return 'No SSA conflicts detected.';
  return report.conflicts
    .map((c) => {
      const target = c.namespace ? `${c.kind}/${c.namespace}/${c.name}` : `${c.kind}/${c.name}`;
      return `${target} field="${c.field}" owner="${c.currentManager}": ${c.message}`;
    })
    .join('\n');
};
