import { isOverlaySource, OVERLAY_SOURCE } from '@build-once-spa/contracts/env';
import type { OverlayLayerSource } from './types.ts';

/** Frozen runtime enum-object for overlay precedence layer sources. */
export const OVERLAY_LAYER_SOURCE = OVERLAY_SOURCE;

/** Runtime type guard validating whether an unknown value is an `OverlayLayerSource`. */
export const isOverlayLayerSource: (value: unknown) => value is OverlayLayerSource = isOverlaySource;
