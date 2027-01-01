import { PR_NAMESPACE_METADATA } from '../preview/prNamespace.ts';
import { WORKLOAD_ERROR_CODE } from '../workloadErrorCode.ts';
import { WorkloadSpecError } from '../workloadSchema.ts';
import type {
  K8sNamespaceRecord,
  NamespaceResourceUsage,
  ReaperNamespaceDecision,
  ReaperOptions,
  ReaperReport,
} from './types.ts';

/** Protected system namespaces that the TTL reaper MUST NEVER delete. */
export const PROTECTED_SYSTEM_NAMESPACES: ReadonlySet<string> = new Set([
  'default', 'kube-system', 'kube-public', 'kube-node-lease',
  'gateway-system', 'cert-manager', 'ingress-nginx', 'monitoring',
]);

const PR_NAMESPACE_RE = /^pr-([1-9]\d*)-[a-z0-9-]+$/;

const resolveNowMs = (now: Date | string | undefined): { readonly iso: string; readonly ms: number } => {
  const date = now instanceof Date ? now : now !== undefined ? new Date(now) : new Date();
  const ms = date.getTime();
  if (Number.isNaN(ms)) throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'Invalid `now` timestamp provided to TTL reaper.');
  return { iso: date.toISOString(), ms };
};

const evaluateNamespace = async (
  ns: K8sNamespaceRecord,
  nowMs: number,
  options: ReaperOptions,
): Promise<ReaperNamespaceDecision> => {
  if (PROTECTED_SYSTEM_NAMESPACES.has(ns.name) || ns.name.startsWith('kube-')) {
    return { namespace: ns.name, action: 'skipped-protected', reason: 'Protected system namespace.' };
  }

  const nameMatch = PR_NAMESPACE_RE.exec(ns.name);
  const prAnnotation = ns.annotations?.[PR_NAMESPACE_METADATA.prNumberAnnotation];
  if (!nameMatch || (!prAnnotation && ns.labels?.[PR_NAMESPACE_METADATA.previewLabel] !== 'true')) {
    return { namespace: ns.name, action: 'skipped-non-pr', reason: 'Namespace does not match ephemeral PR naming and preview metadata.' };
  }

  const prNumber = Number(prAnnotation ?? nameMatch[1]);
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    return { namespace: ns.name, action: 'skipped-non-pr', reason: 'Invalid PR number metadata.' };
  }

  if (options.prNumber !== undefined && prNumber !== options.prNumber) {
    return { namespace: ns.name, prNumber, action: 'skipped-pr-filter', reason: `Filtered out (targeting PR #${options.prNumber}).` };
  }

  if (ns.phase === 'Terminating') {
    return { namespace: ns.name, prNumber, action: 'already-terminating', reason: 'Namespace is already terminating.' };
  }

  const expiresAt = ns.annotations?.[PR_NAMESPACE_METADATA.expiresAtAnnotation];
  if (!expiresAt) {
    return { namespace: ns.name, prNumber, action: 'skipped-invalid-ttl', reason: `Missing ${PR_NAMESPACE_METADATA.expiresAtAnnotation} annotation; failing closed.` };
  }

  const expiresMs = Date.parse(expiresAt);
  if (Number.isNaN(expiresMs)) {
    return { namespace: ns.name, prNumber, expiresAt, action: 'skipped-invalid-ttl', reason: `Malformed ${PR_NAMESPACE_METADATA.expiresAtAnnotation} timestamp "${expiresAt}"; failing closed.` };
  }

  if (expiresMs > nowMs) {
    return { namespace: ns.name, prNumber, expiresAt, action: 'skipped-not-expired', reason: `TTL expires at ${expiresAt}.` };
  }

  if (options.dryRun) {
    return { namespace: ns.name, prNumber, expiresAt, action: 'would-delete', reason: `Expired at ${expiresAt} (dry-run).`, ...(ns.resourceUsage ? { reclaimed: ns.resourceUsage } : {}) };
  }

  const outcome = await options.client.deleteNamespace(ns.name, { dryRun: false });
  const action = outcome === 'deleted' ? 'deleted' : outcome === 'terminating' ? 'already-terminating' : 'not-found';
  return {
    namespace: ns.name,
    prNumber,
    expiresAt,
    action,
    reason: `Expired at ${expiresAt}; delete returned "${outcome}".`,
    ...(outcome === 'deleted' && ns.resourceUsage ? { reclaimed: ns.resourceUsage } : {}),
  };
};

/**
 * Idempotent TTL reaper for ephemeral PR preview namespaces.
 * Never deletes protected or non-PR namespaces and emits a structured reclaimed-resources report.
 */
export const reapExpiredPrNamespaces = async (options: ReaperOptions): Promise<ReaperReport> => {
  const { iso: evaluatedAt, ms: nowMs } = resolveNowMs(options.now);
  const dryRun = options.dryRun === true;
  const namespaces = await options.client.listNamespaces(`${PR_NAMESPACE_METADATA.previewLabel}=true`);
  const sorted = [...namespaces].sort((a, b) => a.name.localeCompare(b.name));

  const decisions: ReaperNamespaceDecision[] = [];
  for (const ns of sorted) decisions.push(await evaluateNamespace(ns, nowMs, options));

  const reclaimedEntries = decisions.filter((d) => d.action === 'deleted' || d.action === 'would-delete');
  const usages: readonly NamespaceResourceUsage[] = reclaimedEntries.map((d) => d.reclaimed).filter((u): u is NamespaceResourceUsage => u !== undefined);
  const expiredActions = new Set(['deleted', 'would-delete', 'already-terminating', 'not-found']);

  return {
    evaluatedAt,
    dryRun,
    scannedCount: sorted.length,
    expiredCount: decisions.filter((d) => expiredActions.has(d.action)).length,
    deletedCount: decisions.filter((d) => d.action === 'deleted').length,
    skippedCount: decisions.filter((d) => d.action.startsWith('skipped-')).length,
    reclaimedNamespaces: reclaimedEntries.map((d) => d.namespace),
    reclaimedResources: {
      totalPods: usages.reduce((sum, u) => sum + (u.pods ?? 0), 0),
      cpuRequests: usages.map((u) => u.cpuRequests).filter((v): v is string => v !== undefined),
      memoryRequests: usages.map((u) => u.memoryRequests).filter((v): v is string => v !== undefined),
    },
    decisions,
  };
};
