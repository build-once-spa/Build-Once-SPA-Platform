import { PR_NAMESPACE_METADATA } from '../preview/prNamespace.ts';
import { WORKLOAD_ERROR_CODE } from '../workloadErrorCode.ts';
import { WorkloadSpecError } from '../workloadSchema.ts';
import { REAPER_DECISION_ACTION } from './reaperEnums.ts';
import { evaluateNamespace, PROTECTED_SYSTEM_NAMESPACES } from './reaperEvaluation.ts';
import type {
  NamespaceResourceUsage,
  ReaperNamespaceDecision,
  ReaperOptions,
  ReaperReport,
} from './types.ts';

export { PROTECTED_SYSTEM_NAMESPACES };

const resolveNowMs = (now: Date | string | undefined): { readonly iso: string; readonly ms: number } => {
  const date = now instanceof Date ? now : now !== undefined ? new Date(now) : new Date();
  const ms = date.getTime();
  if (Number.isNaN(ms)) throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'Invalid `now` timestamp provided to TTL reaper.');
  return { iso: date.toISOString(), ms };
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

  const reclaimedEntries = decisions.filter(
    (d) => d.action === REAPER_DECISION_ACTION.DELETED || d.action === REAPER_DECISION_ACTION.WOULD_DELETE,
  );
  const usages: readonly NamespaceResourceUsage[] = reclaimedEntries
    .map((d) => d.reclaimed)
    .filter((u): u is NamespaceResourceUsage => u !== undefined);
  const expiredActions = new Set<string>([
    REAPER_DECISION_ACTION.DELETED,
    REAPER_DECISION_ACTION.WOULD_DELETE,
    REAPER_DECISION_ACTION.ALREADY_TERMINATING,
    REAPER_DECISION_ACTION.NOT_FOUND,
  ]);

  return {
    evaluatedAt,
    dryRun,
    scannedCount: sorted.length,
    expiredCount: decisions.filter((d) => expiredActions.has(d.action)).length,
    deletedCount: decisions.filter((d) => d.action === REAPER_DECISION_ACTION.DELETED).length,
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
