import { clamp } from './scalarBounds.ts';
import { lerp } from './scalarLerp.ts';

/** Decelerating cubic easing curve normalized on `[0, 1]`. */
export const easeOutCubic = (t: number): number => {
  const u = clamp(t, 0, 1);
  return 1 - Math.pow(1 - u, 3);
};

/** Symmetric cubic ease-in-out curve normalized on `[0, 1]`. */
export const easeInOutCubic = (t: number): number => {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

/** Interpolates scroll position from `from` to `to` at normalized `progress` using `easing`. */
export const interpolateScrollOffset = (
  from: number,
  to: number,
  progress: number,
  easing: (t: number) => number = easeOutCubic,
): number => lerp(from, to, easing(clamp(progress, 0, 1)));
