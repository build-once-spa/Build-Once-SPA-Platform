export { clamp, snap, inverseLerp, lerp, remap } from './scalar.ts';
export {
  DIRECTIONAL_AXIS, rectCenter, rectIntersectionArea, rectsOverlap, directionalDistance, findNearestRectCandidate,
} from './geometry.ts';
export type { Point2D, Rect2D, DirectionalAxis, DirectionalDistanceOptions } from './geometry.ts';
export {
  computeScrollSnapOffset, computeVirtualWindowRange, easeInOutCubic, easeOutCubic, interpolateScrollOffset,
} from './scroll.ts';
export type { VirtualWindowInput, VirtualWindowRange } from './scroll.ts';
export {
  ewma, percentile, quantile, sampleBeta, sampleGamma, sampleNormal, selectUcb1Index, ucb1Score,
} from './stats.ts';
export type { Ucb1ArmLike } from './stats.ts';
export { createContinuousQuantizer, createUniformQuantizer } from './quantize.ts';
export type { ContinuousBand, ContinuousQuantizerSpec, ContinuousQuantizer } from './quantize.ts';
