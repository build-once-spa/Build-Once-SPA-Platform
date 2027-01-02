import { computePriorityScore } from './priorityScorePolicy.ts';
import {
  CLEAR_FIELD_MUTATION,
  UPDATE_NUMBER_MUTATION,
  graphQl,
  hasErrors,
} from './priorityScoreGraphql.ts';
import type { ResolvedPriorityScorePolicy } from '../types/policy.ts';
import type {
  BoardItem,
  BoardSnapshot,
  MetricRecord,
  PriorityScoreDrift,
  PriorityScoreMissingSample,
} from '../types/priorityScore.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';

/** Mutable counters and drift sink for Priority Score item reconciliation. */
export interface ItemState {
  readonly drift: PriorityScoreDrift[];
  readonly missing: Map<string, PriorityScoreMissingSample>;
  readonly dryRun: boolean;
  readonly timeoutMs: number;
  valuesUpdated: number;
  valuesCleared: number;
}

const clearScoreField = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  board: BoardSnapshot,
  item: BoardItem,
  fieldId: string,
  state: ItemState,
): Promise<boolean> => {
  const cleared = await graphQl(fetchImpl, url, board.token, state.timeoutMs, CLEAR_FIELD_MUTATION, {
    projectId: board.projectId, itemId: item.itemId, fieldId,
  });
  const ok = cleared.status >= 200 && cleared.status < 300 && !hasErrors(cleared.payload);
  if (ok) state.valuesCleared += 1;
  return ok;
};

export const reconcileBoardItems = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  board: BoardSnapshot,
  fieldId: string | undefined,
  metrics: ReadonlyMap<string, MetricRecord>,
  policy: ResolvedPriorityScorePolicy,
  state: ItemState,
): Promise<void> => {
  for (const item of board.items) {
    const key = `${item.repo}#${item.issueNumber}`;
    const current = item.numbers.get(policy.fieldName)
      ?? policy.legacyFieldNames.map((name) => item.numbers.get(name)).find((value) => value !== undefined);
    const metric = metrics.get(key);
    const missing: string[] = [];

    if (metric?.conflict) {
      state.drift.push({
        kind: 'source-conflict', projectId: board.projectId, repo: item.repo, issueNumber: item.issueNumber,
        title: item.title, expected: 'single ROI/Effort Points value', actual: 'conflicting board values',
      });
      continue;
    }
    if (metric?.roi === undefined) missing.push(policy.roiFieldName);
    if (metric?.effort === undefined) missing.push(policy.effortFieldName);

    if (missing.length > 0) {
      if (!state.missing.has(key)) state.missing.set(key, {
        repo: item.repo,
        issueNumber: item.issueNumber,
        title: item.title,
        missing,
      });
      if (current === undefined) continue;
      if (item.state.toUpperCase() === 'CLOSED') continue;

      if (fieldId && !state.dryRun && await clearScoreField(fetchImpl, url, board, item, fieldId, state)) continue;
      state.drift.push({
        kind: 'score-value', projectId: board.projectId, repo: item.repo, issueNumber: item.issueNumber,
        title: item.title, expected: `unscored (missing ${missing.join(', ')})`, actual: String(current),
      });
      continue;
    }

    const computed = computePriorityScore(metric?.roi, metric?.effort, policy.decimals);
    if (!computed.ok) {
      state.drift.push({
        kind: 'invalid-source', projectId: board.projectId, repo: item.repo, issueNumber: item.issueNumber,
        title: item.title, expected: 'ROI / positive effort-days',
        actual: `ROI=${metric?.roi}, Effort=${metric?.effort}`,
      });
      continue;
    }

    const expected = computed.score;
    if (current !== undefined && Math.abs(current - expected) <= 1e-6) continue;
    if (state.dryRun) {
      state.drift.push({
        kind: 'score-value', projectId: board.projectId, repo: item.repo, issueNumber: item.issueNumber,
        title: item.title, expected: String(expected), actual: current === undefined ? 'missing' : String(current),
      });
      continue;
    }
    if (!fieldId) continue;

    const updated = await graphQl(fetchImpl, url, board.token, state.timeoutMs, UPDATE_NUMBER_MUTATION, {
      projectId: board.projectId, itemId: item.itemId, fieldId, number: expected,
    });
    if (updated.status >= 200 && updated.status < 300 && !hasErrors(updated.payload)) {
      state.valuesUpdated += 1;
    } else {
      state.drift.push({
        kind: 'mutation-failed', projectId: board.projectId, repo: item.repo, issueNumber: item.issueNumber,
        title: item.title, expected: String(expected), actual: `mutation failed (HTTP ${updated.status})`,
      });
    }
  }
};

