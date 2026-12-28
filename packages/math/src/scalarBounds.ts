/** Clamps `value` to `[min, max]`, normalizing inverted bounds and falling back to `lo` for non-finite inputs. */
export const clamp = (value: number, min: number, max: number): number => {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  if (!Number.isFinite(value)) return lo;
  return Math.min(hi, Math.max(lo, value));
};

/** Snaps `value` to the nearest multiple of `step` offset from `origin` (default `0`). */
export const snap = (value: number, step: number, origin = 0): number => {
  if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0) return value;
  const base = Number.isFinite(origin) ? origin : 0;
  return base + Math.round((value - base) / step) * step;
};
