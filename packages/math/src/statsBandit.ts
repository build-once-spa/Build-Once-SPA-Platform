/** Minimal reward/impression counters accepted by UCB1 scoring helpers. */
export interface Ucb1ArmLike {
  readonly rewards: number;
  readonly impressions: number;
}

/** Computes the Upper Confidence Bound (UCB1) score (`Infinity` when `impressions <= 0`). */
export const ucb1Score = (rewards: number, impressions: number, totalImpressions: number, explorationC = Math.SQRT2): number => {
  if (impressions <= 0) return Infinity;
  return rewards / impressions + explorationC * Math.sqrt(Math.log(Math.max(1, totalImpressions) + 1) / impressions);
};

/** Returns the index of the highest-scoring UCB1 arm (`-1` when `arms` is empty). */
export const selectUcb1Index = (arms: ReadonlyArray<Ucb1ArmLike>, explorationC = Math.SQRT2): number => {
  if (arms.length === 0) return -1;
  let totalImpressions = 0;

  for (let i = 0; i < arms.length; i += 1) {
    const arm = arms[i];
    if (!arm || arm.impressions <= 0) return i;
    totalImpressions += arm.impressions;
  }

  let bestIdx = 0;
  let bestScore = -Infinity;

  for (let i = 0; i < arms.length; i += 1) {
    const arm = arms[i];
    if (!arm) continue;
    const score = ucb1Score(arm.rewards, arm.impressions, totalImpressions, explorationC);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
};
