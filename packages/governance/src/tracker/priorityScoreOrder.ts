import { computePriorityScore, orderByPriorityScore } from './priorityScorePolicy.ts';
import type { PriorityScoreOrderCandidate, ResolvedPriorityScorePolicy } from './priorityScorePolicy.ts';
import type { BoardSnapshot, MetricRecord, PriorityScoreRankAdvisory } from './priorityScoreTypes.ts';

export function collectRankAdvisories(
  boards: readonly BoardSnapshot[],
  metrics: ReadonlyMap<string, MetricRecord>,
  policy: ResolvedPriorityScorePolicy,
): readonly PriorityScoreRankAdvisory[] {
  if (!policy.reportRankAdvisory) return [];
  const candidates: Array<PriorityScoreOrderCandidate & { currentRank?: number }> = [];
  const seen = new Set<string>();

  for (const board of boards) {
    for (const item of board.items) {
      const key = `${item.repo}#${item.issueNumber}`;
      if (seen.has(key) || item.state.toUpperCase() === 'CLOSED') continue;
      const rank = item.numbers.get('Rank');
      const metric = metrics.get(key);

      if (rank === undefined && metric === undefined) continue;
      if (metric?.conflict || metric?.roi === undefined || metric?.effort === undefined) continue;
      const computed = computePriorityScore(metric.roi, metric.effort, policy.decimals);
      if (!computed.ok) continue;
      seen.add(key);
      candidates.push({
        repo: item.repo, issueNumber: item.issueNumber, score: computed.score,
        roi: metric.roi, effortDays: metric.effort, ...(rank !== undefined ? { currentRank: rank } : {}),
      });
    }
  }

  return orderByPriorityScore(candidates)
    .map((candidate, index) => ({
      repo: candidate.repo, issueNumber: candidate.issueNumber, recommendedRank: index + 1,
      score: candidate.score, ...(candidate.currentRank !== undefined ? { currentRank: candidate.currentRank } : {}),
    }))
    .filter((row) => row.currentRank !== undefined && row.currentRank !== row.recommendedRank);
}

