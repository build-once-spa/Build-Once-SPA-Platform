import type {
  AbStudyArtifact,
  AbTrialStatsOptions,
  AbTrialStatsSummary,
  PairedMetricSummary,
} from './abStudyContract.ts';

const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((acc, val) => acc + val, 0) / values.length;

const median = (values: readonly number[]): number => {
  if (values.length === 0) {
    return 0;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted.at(mid) ?? 0;
  return sorted.length % 2 === 1 ? upper : ((sorted.at(mid - 1) ?? 0) + upper) / 2;
};

const computeWilcoxon = (deltas: readonly number[]): { wPlus: number; wMinus: number; nonZeroN: number } => {
  const nonZero = deltas
    .filter((delta) => delta !== 0)
    .map((delta) => ({ sign: delta > 0 ? 1 : -1, abs: Math.abs(delta) }))
    .sort((a, b) => a.abs - b.abs);

  let wPlus = 0;
  let wMinus = 0;
  let index = 0;

  while (index < nonZero.length) {
    const current = nonZero.at(index);
    if (!current) {
      break;
    }

    let end = index;
    while (end + 1 < nonZero.length && nonZero.at(end + 1)?.abs === current.abs) {
      end += 1;
    }

    const avgRank = (index + 1 + end + 1) / 2;
    for (let k = index; k <= end; k += 1) {
      const entry = nonZero.at(k);
      if (entry && entry.sign > 0) {
        wPlus += avgRank;
      } else {
        wMinus += avgRank;
      }
    }
    index = end + 1;
  }

  return { wPlus, wMinus, nonZeroN: nonZero.length };
};

const computeBootstrapCi95 = (deltas: readonly number[], samples: number, seed: number): readonly [number, number] => {
  if (deltas.length === 0) {
    return [0, 0] as const;
  }

  let state = seed >>> 0;
  const means: number[] = [];

  for (let s = 0; s < samples; s += 1) {
    let sum = 0;
    for (let i = 0; i < deltas.length; i += 1) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const pick = Math.floor((state / 4294967296) * deltas.length);
      sum += deltas.at(pick) ?? 0;
    }
    means.push(sum / deltas.length);
  }

  means.sort((a, b) => a - b);
  return [means.at(Math.floor(0.025 * (means.length - 1))) ?? 0, means.at(Math.ceil(0.975 * (means.length - 1))) ?? 0] as const;
};

/** Computes paired delta, paired t-statistic, Wilcoxon signed-rank, and 95% bootstrap CI. */
export const computePairedMetricSummary = (
  t0Values: readonly number[],
  t1Values: readonly number[],
  options: AbTrialStatsOptions = {},
): PairedMetricSummary => {
  if (t0Values.length !== t1Values.length) {
    throw new Error(`AB_PAIR_LENGTH_MISMATCH: t0=${t0Values.length}, t1=${t1Values.length}`);
  }

  const n = t0Values.length;
  const deltas = t0Values.map((t0Val, idx) => (t1Values.at(idx) ?? 0) - t0Val);
  const meanDelta = mean(deltas);
  const variance = n > 1 ? deltas.reduce((acc, delta) => acc + (delta - meanDelta) ** 2, 0) / (n - 1) : 0;

  const stdDevDelta = Math.sqrt(variance);
  const pairedTStat = n > 1 && stdDevDelta > 0 ? meanDelta / (stdDevDelta / Math.sqrt(n)) : 0;
  const wilcoxon = computeWilcoxon(deltas);
  const bootstrapCi95 = computeBootstrapCi95(deltas, options.bootstrapSamples ?? 1000, options.seed ?? 42);

  return {
    n,
    t0Mean: mean(t0Values),
    t1Mean: mean(t1Values),
    meanDelta,
    medianDelta: median(deltas),
    stdDevDelta,
    pairedTStat,
    wilcoxonWPlus: wilcoxon.wPlus,
    wilcoxonWMinus: wilcoxon.wMinus,
    wilcoxonSignedRank: Math.min(wilcoxon.wPlus, wilcoxon.wMinus),
    wilcoxonNonZeroN: wilcoxon.nonZeroN,
    bootstrapCi95,
  };
};

/** Summarizes paired duration, token, step, and first-pass gate deltas for an A/B study artifact. */
export const summarizeAbStudyTrials = (
  artifact: AbStudyArtifact,
  options: AbTrialStatsOptions = {},
): AbTrialStatsSummary => {
  const n = artifact.trials.length;
  const t0Passes = artifact.trials.filter((trial) => trial.t0.firstPassGatePassed).length;
  const t1Passes = artifact.trials.filter((trial) => trial.t1.firstPassGatePassed).length;

  const t1OnlyPassCount = artifact.trials.filter((trial) => !trial.t0.firstPassGatePassed && trial.t1.firstPassGatePassed).length;
  const t0OnlyPassCount = artifact.trials.filter((trial) => trial.t0.firstPassGatePassed && !trial.t1.firstPassGatePassed).length;
  const t0PassRate = n === 0 ? 0 : t0Passes / n;
  const t1PassRate = n === 0 ? 0 : t1Passes / n;

  return {
    schemaVersion: '1.0.0',
    studyId: artifact.studyId,
    pairCount: n,
    durationMs: computePairedMetricSummary(artifact.trials.map((t) => t.t0.durationMs), artifact.trials.map((t) => t.t1.durationMs), options),
    totalTokens: computePairedMetricSummary(artifact.trials.map((t) => t.t0.totalTokens), artifact.trials.map((t) => t.t1.totalTokens), options),
    stepCount: computePairedMetricSummary(artifact.trials.map((t) => t.t0.stepCount), artifact.trials.map((t) => t.t1.stepCount), options),
    firstPassGate: {
      n,
      t0PassRate,
      t1PassRate,
      deltaPassRate: t1PassRate - t0PassRate,
      t1OnlyPassCount,
      t0OnlyPassCount,
    },
  };
};
