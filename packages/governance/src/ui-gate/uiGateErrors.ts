import type { UiGateErrorCode, UiVerificationTier } from './types.ts';

/** Metadata descriptor coupled to each `UiGateErrorCode`. */
export interface UiGateErrorDescriptor {
  readonly code: UiGateErrorCode;
  readonly tier: UiVerificationTier | null;
  readonly title: string;
  readonly defaultMessage: string;
}

/** Exhaustive frozen descriptor registry for `UiGateErrorCode`. */
export const UI_GATE_ERROR_REGISTRY: Readonly<Record<UiGateErrorCode, UiGateErrorDescriptor>> = Object.freeze({
  INVALID_SPEC: Object.freeze({
    code: 'INVALID_SPEC',
    tier: null,
    title: 'Invalid UI Gate Spec',
    defaultMessage: 'Four-tier UI verification gate specification is invalid.',
  }),
  TIER1_HAPPY_PATH_FAILED: Object.freeze({
    code: 'TIER1_HAPPY_PATH_FAILED',
    tier: 1,
    title: 'Tier 1 Happy Path Failed',
    defaultMessage: 'Tier 1 happy-path route or selector check failed.',
  }),
  TIER2_BOUNDARY_FAILED: Object.freeze({
    code: 'TIER2_BOUNDARY_FAILED',
    tier: 2,
    title: 'Tier 2 Boundary Failed',
    defaultMessage: 'Tier 2 viewport, zero-value, or media boundary invariant failed.',
  }),
  TIER3_MATRIX_FAILED: Object.freeze({
    code: 'TIER3_MATRIX_FAILED',
    tier: 3,
    title: 'Tier 3 Matrix Failed',
    defaultMessage: 'Tier 3 cross-feature transition check failed.',
  }),
  TIER4_CDP_DRAG_FAILED: Object.freeze({
    code: 'TIER4_CDP_DRAG_FAILED',
    tier: 4,
    title: 'Tier 4 CDP Drag Failed',
    defaultMessage: 'Tier 4 CDP pointer-drag interaction failed.',
  }),
  TIER4_CONTRAST_FAILED: Object.freeze({
    code: 'TIER4_CONTRAST_FAILED',
    tier: 4,
    title: 'Tier 4 Contrast Failed',
    defaultMessage: 'Tier 4 WCAG contrast ratio check failed.',
  }),
  INVALID_COLOR_INPUT: Object.freeze({
    code: 'INVALID_COLOR_INPUT',
    tier: 4,
    title: 'Invalid Color Input',
    defaultMessage: 'Color sample is not a valid hex or rgb()/rgba() string.',
  }),
  RUNNER_ERROR: Object.freeze({
    code: 'RUNNER_ERROR',
    tier: null,
    title: 'UI Gate Runner Error',
    defaultMessage: 'Injected UI gate browser/CDP runner threw an unexpected error.',
  }),
});

/** Typed error thrown by UI gate CDP helpers and runners with a coupled descriptor. */
export class UiGateError extends Error {
  readonly code: UiGateErrorCode;
  readonly descriptor: UiGateErrorDescriptor;

  constructor(code: UiGateErrorCode, detail?: string) {
    const descriptor = UI_GATE_ERROR_REGISTRY[code];
    super(`${code}: ${detail ?? descriptor.defaultMessage}`);
    this.name = 'UiGateError';
    this.code = code;
    this.descriptor = descriptor;
  }
}
