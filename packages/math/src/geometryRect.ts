/** Cartesian 2D point in CSS pixels. */
export interface Point2D {
  readonly x: number;
  readonly y: number;
}

/** Axis-aligned 2D rectangle in viewport or container coordinates. */
export interface Rect2D {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Computes the geometric center `(x, y)` of a `Rect2D`. */
export const rectCenter = (rect: Rect2D): Point2D => ({
  x: rect.left + rect.width / 2,
  y: rect.top + rect.height / 2,
});

/** Returns `true` when two positive-area `Rect2D` bounds overlap. */
export const rectsOverlap = (a: Rect2D, b: Rect2D): boolean => {
  if (a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) return false;
  return (
    a.left < b.left + b.width &&
    a.left + a.width > b.left &&
    a.top < b.top + b.height &&
    a.top + a.height > b.top
  );
};

/** Computes the overlapping pixel area of two `Rect2D` bounds (`0` when disjoint). */
export const rectIntersectionArea = (a: Rect2D, b: Rect2D): number => {
  if (!rectsOverlap(a, b)) return 0;
  const xOverlap = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const yOverlap = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return Math.max(0, xOverlap) * Math.max(0, yOverlap);
};
