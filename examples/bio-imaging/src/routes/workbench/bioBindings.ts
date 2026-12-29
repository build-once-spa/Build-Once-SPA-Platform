import { SLICE_DEPTH_RANGE, WINDOW_LEVEL_RANGE, WINDOW_WIDTH_RANGE } from '#bio/shared/data/bioSliderSpecs';
import { MUTATION_PRESETS } from '#bio/features/codec/index';
import type { ColormapLut, SliceViewerSettings } from '#bio/shared/types';

const parseColormapLut = (raw: string | undefined): ColormapLut | null => {
  switch (raw) {
    case 'grayscale':
    case 'viridis':
    case 'thermal':
    case 'sobel':
      return raw;
    default:
      return null;
  }
};

const clampToRange = (value: number, range: { readonly min: number; readonly max: number; readonly fallback: number }): number => {
  return Number.isFinite(value) ? Math.min(range.max, Math.max(range.min, value)) : range.fallback;
};

/** Callbacks coordinating slice shader controls, mutation presets, and 100K-base race triggers. */
export interface BioControlCallbacks {
  readonly onSliceLiveUpdate: (regeneratePhantom: boolean) => void;
  readonly onLutChange: (lut: ColormapLut) => void;
  readonly onMutationPreset: (presetId: string) => void;
  readonly onRunBenchmark: (scrollIntoView: boolean, triggerId: string) => void;
}

/** Wires WW/WL/Z sliders, colormap LUT tabs, Mutate 1 DNA Letter buttons, and Speed Race actions. */
export const bindBioControls = (
  rootEl: HTMLElement,
  settings: SliceViewerSettings,
  cb: BioControlCallbacks,
): void => {
  const wwSlider = rootEl.querySelector<HTMLInputElement>('#slider-ww');
  const wlSlider = rootEl.querySelector<HTMLInputElement>('#slider-wl');
  const zSlider = rootEl.querySelector<HTMLInputElement>('#slider-z');

  const onWw = (): void => {
    if (!wwSlider) return;
    settings.windowWidth = clampToRange(Number(wwSlider.value), WINDOW_WIDTH_RANGE);
    wwSlider.setAttribute('aria-valuetext', `${settings.windowWidth} raw 16-bit intensity units (range ${WINDOW_WIDTH_RANGE.min} to ${WINDOW_WIDTH_RANGE.max})`);
    const out = rootEl.querySelector('#val-ww');
    if (out) out.textContent = String(settings.windowWidth);
    cb.onSliceLiveUpdate(false);
  };

  const onWl = (): void => {
    if (!wlSlider) return;
    settings.windowLevel = clampToRange(Number(wlSlider.value), WINDOW_LEVEL_RANGE);
    wlSlider.setAttribute('aria-valuetext', `${settings.windowLevel} raw 16-bit intensity units (range ${WINDOW_LEVEL_RANGE.min} to ${WINDOW_LEVEL_RANGE.max})`);
    const out = rootEl.querySelector('#val-wl');
    if (out) out.textContent = String(settings.windowLevel);
    cb.onSliceLiveUpdate(false);
  };

  const onZ = (): void => {
    if (!zSlider) return;
    settings.sliceZ = clampToRange(Number(zSlider.value), SLICE_DEPTH_RANGE);
    zSlider.setAttribute('aria-valuetext', `Slice depth ${settings.sliceZ.toFixed(2)} of 1.00 normalized (0 = bottom, 1 = top)`);
    const out = rootEl.querySelector('#val-z');
    if (out) out.textContent = settings.sliceZ.toFixed(2);
    cb.onSliceLiveUpdate(true);
  };

  wwSlider?.addEventListener('input', onWw);
  wwSlider?.addEventListener('change', onWw);
  wlSlider?.addEventListener('input', onWl);
  wlSlider?.addEventListener('change', onWl);
  zSlider?.addEventListener('input', onZ);
  zSlider?.addEventListener('change', onZ);

  rootEl.querySelectorAll<HTMLButtonElement>('[data-lut-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = parseColormapLut(btn.dataset['lutMode']);
      if (next) cb.onLutChange(next);
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('[data-mutation-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset['mutationPreset'] ?? '';
      if (MUTATION_PRESETS.some((p) => p.id === id)) cb.onMutationPreset(id);
    });
  });

  rootEl.querySelector('#btn-run-dna-race')?.addEventListener('click', () => cb.onRunBenchmark(false, 'btn-run-dna-race'));
  rootEl.querySelector('#btn-hero-race')?.addEventListener('click', () => cb.onRunBenchmark(true, 'btn-hero-race'));
};
