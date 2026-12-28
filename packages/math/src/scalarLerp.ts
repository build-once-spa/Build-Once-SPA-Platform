import { clamp } from './scalarBounds.ts';

/** Linearly interpolates between `start` and `end` by factor `t`. */
export const lerp = (start: number, end: number, t: number): number =>
  start + (end - start) * t;

/** Computes the normalized factor `t` of `value` within `[start, end]` (returns `0` when `start === end`). */
export const inverseLerp = (start: number, end: number, value: number): number => {
  const span = end - start;
  if (span === 0 || !Number.isFinite(value) || !Number.isFinite(span)) return 0;
  return (value - start) / span;
};

/** Maps `value` from `[inMin, inMax]` into `[outMin, outMax]`, optionally clamping to output bounds. */
export const remap = (
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
  clampOutput = false,
): number => {
  const rawT = inverseLerp(inMin, inMax, value);
  const t = clampOutput ? clamp(rawT, 0, 1) : rawT;
  return lerp(outMin, outMax, t);
};
