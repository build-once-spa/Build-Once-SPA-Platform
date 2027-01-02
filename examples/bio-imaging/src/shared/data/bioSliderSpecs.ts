/** Canonical numeric bounds, steps, and defaults for the Bio-Imaging slice controls. */
export interface BioSliderRange {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly fallback: number;
}

/** Raw 16-bit window width (contrast) domain exposed by the CT/MRI slice shader. */
export const WINDOW_WIDTH_RANGE: BioSliderRange = Object.freeze({
  min: 4000,
  max: 65535,
  step: 500,
  fallback: 42000,
});

/** Raw 16-bit window level (brightness center) domain exposed by the CT/MRI slice shader. */
export const WINDOW_LEVEL_RANGE: BioSliderRange = Object.freeze({
  min: 0,
  max: 65535,
  step: 500,
  fallback: 26000,
});

/** Normalized 0..1 slice depth domain (0 = bottom, 0.5 = mid-slice, 1 = top). */
export const SLICE_DEPTH_RANGE: BioSliderRange = Object.freeze({
  min: 0,
  max: 1,
  step: 0.02,
  fallback: 0.5,
});

/** Formats a raw 16-bit intensity value with thousands separators for scale labels. */
export const formatRawIntensity = (value: number): string => {
  return Math.round(value).toLocaleString('en-US');
};
