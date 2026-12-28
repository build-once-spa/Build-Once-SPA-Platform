import { clamp } from './scalarBounds.ts';
import { lerp } from './scalarLerp.ts';

/** Computes an Exponentially Weighted Moving Average step with `alpha` clamped to `[0, 1]`. */
export const ewma = (previous: number, sample: number, alpha: number): number => {
  if (!Number.isFinite(sample)) return previous;
  if (!Number.isFinite(previous)) return sample;
  const a = clamp(alpha, 0, 1);
  return previous * (1 - a) + sample * a;
};

/** Computes the linear-interpolated quantile `q` in `[0, 1]` over finite numbers (`0` when empty). */
export const quantile = (values: ReadonlyArray<number>, q: number): number => {
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;

  const p = clamp(q, 0, 1);
  const pos = p * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);

  const loVal = sorted[lo] ?? 0;
  const hiVal = sorted[hi] ?? loVal;
  return lo === hi ? loVal : lerp(loVal, hiVal, pos - lo);
};

/** Computes the linear-interpolated `p`-th percentile (`0..100`) over finite numbers. */
export const percentile = (values: ReadonlyArray<number>, p: number): number =>
  quantile(values, clamp(p, 0, 100) / 100);
