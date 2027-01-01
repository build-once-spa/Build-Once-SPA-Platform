import { HTTP_DEFAULTS } from '../httpDefaults.ts';
import { resolveProjectBoardTokens } from '../board/deliveryParityScan.ts';
import type { ResolvedPriorityScorePolicy } from '../types/policy.ts';
import type {
  BoardSnapshot,
  MetricRecord,
  PriorityScoreDrift,
  PriorityScoreMissingSample,
  ReconcilePriorityScoreOptions,
  ReconcilePriorityScoreReport,
} from '../types/priorityScore.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { ensureScoreField, type EnsureFieldState } from './priorityScoreField.ts';
import { resolveGraphqlUrl, scanBoard } from './priorityScoreGraphql.ts';
import { reconcileBoardItems, type ItemState } from './priorityScoreItems.ts';
import { collectRankAdvisories } from './priorityScoreOrder.ts';
import { resolvePriorityScorePolicy } from './priorityScorePolicy.ts';

const recordMetric = (
  metrics: Map<string, MetricRecord>,
  key: string,
  roi: number | undefined,
  effort: number | undefined,
): void => {
  const record = metrics.get(key) ?? { conflict: false };

  if (roi !== undefined) {
    if (record.roi !== undefined && record.roi !== roi) record.conflict = true;
    else record.roi = roi;
  }
  if (effort !== undefined) {
    if (record.effort !== undefined && record.effort !== effort) record.conflict = true;
    else record.effort = effort;
  }
  metrics.set(key, record);
};

const collectMetrics = (boards: readonly BoardSnapshot[], policy: ResolvedPriorityScorePolicy): Map<string, MetricRecord> => {
  const metrics = new Map<string, MetricRecord>();

  for (const board of boards) {
    for (const item of board.items) {
      const key = `${item.repo}#${item.issueNumber}`;
      recordMetric(metrics, key, item.numbers.get(policy.roiFieldName), item.numbers.get(policy.effortFieldName));
    }
  }
  return metrics;
};

/** Reconciles the computed Priority Score field, values, and advisory default order across configured boards. */
export const reconcilePriorityScore = async (
  options: ReconcilePriorityScoreOptions,
): Promise<ReconcilePriorityScoreReport> => {
  const policy = options.policy ?? resolvePriorityScorePolicy();
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const url = resolveGraphqlUrl(options);
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const dryRun = Boolean(options.dryRun);
  const tokens = await resolveProjectBoardTokens({
    ...(options.token === undefined ? {} : { token: options.token }),
    ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
    ...(options.getToken === undefined ? {} : { getToken: options.getToken }),
    ownerLogins: options.ownerLogins ?? [],
  });

  const boards: BoardSnapshot[] = [];
  const drift: PriorityScoreDrift[] = [];
  let itemsScanned = 0;

  for (const projectId of [...new Set(options.projectIds.map((id) => id.trim()).filter(Boolean))]) {
    const scanned = await scanBoard(options, fetchImpl, url, tokens, projectId);
    itemsScanned += scanned.itemsScanned;

    if (!scanned.board) {
      drift.push({
        kind: 'project-access', projectId,
        expected: 'Projects v2 read/write access with ROI/Effort fields', actual: 'access denied or missing board',
      });
      continue;
    }
    boards.push(scanned.board);
  }

  const metrics = collectMetrics(boards, policy);
  const fieldState: EnsureFieldState = { drift, fieldsCreated: 0, fieldsRenamed: 0 };
  const itemState: ItemState = {
    drift, missing: new Map<string, PriorityScoreMissingSample>(), dryRun, timeoutMs,
    valuesUpdated: 0, valuesCleared: 0,
  };

  for (const board of boards) {
    const fieldId = await ensureScoreField(fetchImpl, url, board, policy, fieldState, dryRun, timeoutMs);
    await reconcileBoardItems(fetchImpl, url, board, fieldId, metrics, policy, itemState);
  }

  const rankAdvisories = collectRankAdvisories(boards, metrics, policy);
  const missingMetadataSamples = [...itemState.missing.values()].slice(0, 20);
  const changesDetected = drift.length;
  const changesApplied = fieldState.fieldsCreated + fieldState.fieldsRenamed
    + itemState.valuesUpdated + itemState.valuesCleared;
  const uniqueIssues = new Set(boards.flatMap((board) => board.items.map((item) => `${item.repo}#${item.issueNumber}`)));

  return {
    ok: drift.length === 0,
    dryRun,
    boardsScanned: boards.length,
    itemsScanned,
    issuesScanned: uniqueIssues.size,
    fieldsCreated: fieldState.fieldsCreated,
    fieldsRenamed: fieldState.fieldsRenamed,
    valuesUpdated: itemState.valuesUpdated,
    valuesCleared: itemState.valuesCleared,
    changesDetected,
    changesApplied,
    itemsMissingMetadata: itemState.missing.size,
    missingMetadataSamples,
    rankAdvisories,
    drift,
  };
};
