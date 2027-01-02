import { rectCenter, type Point2D, type Rect2D } from './geometryRect.ts';

/** Cardinal directional navigation axis. */
export type DirectionalAxis = 'up' | 'down' | 'left' | 'right';

/** Configuration for orthogonal-weighted directional distance scoring. */
export interface DirectionalDistanceOptions {
  readonly orthogonalPenalty?: number;
  readonly minPrimaryDelta?: number;
}

const DEFAULT_ORTHOGONAL_PENALTY = 2.5;

const resolveDeltas = (dx: number, dy: number, dir: DirectionalAxis | string, min: number): [number, number] | null => {
  if (dir === 'right' && dx > min) return [dx, Math.abs(dy)];
  if (dir === 'left' && dx < -min) return [-dx, Math.abs(dy)];
  if (dir === 'down' && dy > min) return [dy, Math.abs(dx)];
  if (dir === 'up' && dy < -min) return [-dy, Math.abs(dx)];
  return null;
};

/** Scores directional distance from `from` to `to` along `direction` with orthogonal penalty (`Infinity` if outside direction). */
export const directionalDistance = (
  from: Point2D,
  to: Point2D,
  direction: DirectionalAxis | string,
  options: DirectionalDistanceOptions = {},
): number => {
  const pair = resolveDeltas(to.x - from.x, to.y - from.y, direction, options.minPrimaryDelta ?? 0);
  if (!pair) return Infinity;
  return pair[0] + pair[1] * (options.orthogonalPenalty ?? DEFAULT_ORTHOGONAL_PENALTY);
};

/** Selects the lowest-score directional candidate from `candidates` relative to `currentRect`. */
export const findNearestRectCandidate = <T extends { readonly rect: Rect2D }>(
  currentRect: Rect2D | null | undefined,
  candidates: ReadonlyArray<T>,
  direction: DirectionalAxis | string,
  options: DirectionalDistanceOptions = {},
): T | null => {
  if (!currentRect || candidates.length === 0) return null;
  const origin = rectCenter(currentRect);
  let best: T | null = null;
  let bestScore = Infinity;

  for (const candidate of candidates) {
    if (candidate.rect.width === 0 && candidate.rect.height === 0) continue;
    const score = directionalDistance(origin, rectCenter(candidate.rect), direction, options);
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
};
