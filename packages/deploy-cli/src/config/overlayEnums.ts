import { createEnumGuard } from '@build-once-spa/contracts/enums';
import type { OverlayLayerSource } from './types.ts';

/** Frozen runtime enum-object for overlay precedence layer sources. */
export const OVERLAY_LAYER_SOURCE = /*#__PURE__*/ Object.freeze({
  BASE: 'base',
  CHANNEL: 'channel',
  ENV: 'env',
} as const);

/** Runtime type guard validating whether an unknown value is an `OverlayLayerSource`. */
export const isOverlayLayerSource: (value: unknown) => value is OverlayLayerSource =
  createEnumGuard(OVERLAY_LAYER_SOURCE);
