import { computePriorityScore, orderByPriorityScore } from '@build-once-spa/governance/tracker';
import type {
  BacklogIssueInput,
  PriorityRankEntry,
  PriorityReconcileItem,
  PriorityReconcileReport,
  ReconcilePriorityOptions,
} from './types/audit.ts';

/** Reconciles `Priority Score = round(ROI / Effort Points, decimals)` across normalized backlog items. */
export const reconcileBacklogPriorityScores = (
  items: readonly BacklogIssueInput[],
  options: ReconcilePriorityOptions = {},
): PriorityReconcileReport => {
  const dryRun = options.dryRun ?? true;
  const decimals = options.decimals ?? 2;
  const tolerance = 10 ** -(decimals + 1);

  const sortedItems = [...items].sort((a, b) => a.repo.localeCompare(b.repo) || a.number - b.number);
  const reconciled: PriorityReconcileItem[] = [];
  const rankCandidates: PriorityRankEntry[] = [];
  let changesDetected = 0;

  for (const item of sortedItems) {
    const computed = computePriorityScore(item.roi, item.effortPoints, decimals);
    if (!computed.ok || computed.score === undefined || item.roi === undefined || item.effortPoints === undefined) {
      reconciled.push({
        repo: item.repo,
        number: item.number,
        title: item.title,
        ...(item.roi === undefined ? {} : { roi: item.roi }),
        ...(item.effortPoints === undefined ? {} : { effortPoints: item.effortPoints }),
        ...(item.priorityScore === undefined ? {} : { currentPriorityScore: item.priorityScore }),
        status: 'missing-inputs',
        action: 'skip',
      });
      continue;
    }

    const score = computed.score;
    rankCandidates.push({
      repo: item.repo,
      issueNumber: item.number,
      score,
      roi: item.roi,
      effortDays: item.effortPoints,
    });

    const hasDrift =
      item.priorityScore === undefined ||
      !Number.isFinite(item.priorityScore) ||
      Math.abs(item.priorityScore - score) > tolerance;

    if (hasDrift) changesDetected += 1;

    reconciled.push({
      repo: item.repo,
      number: item.number,
      title: item.title,
      roi: item.roi,
      effortPoints: item.effortPoints,
      ...(item.priorityScore === undefined ? {} : { currentPriorityScore: item.priorityScore }),
      computedPriorityScore: score,
      status: hasDrift ? 'drift' : 'clean',
      action: hasDrift ? 'update' : 'none',
    });
  }

  return {
    schemaVersion: '1.0',
    ok: changesDetected === 0,
    dryRun,
    itemsScanned: sortedItems.length,
    changesDetected,
    changesApplied: dryRun ? 0 : changesDetected,
    items: reconciled,
    orderedRank: orderByPriorityScore(rankCandidates),
  };
};
