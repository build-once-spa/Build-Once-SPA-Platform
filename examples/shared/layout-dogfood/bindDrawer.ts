import {
  containerWidthToScale,
  scaleToContainerWidth,
  type DisplayMatrixController,
} from '../display-matrix/index.ts';
import { isEditableElement, patchDogfoodReadoutsInPlace } from './drawerHelpers.ts';
import { runLiveContainmentSweep } from './layoutDogfoodSweep.ts';
import { DOGFOOD_DEVICE_PRESETS } from './presets.ts';
import type { DogfoodDrawerState, DogfoodRootLike } from './types.ts';

/** Binds Shift+D, Escape, Strict Binding toggle, DeviceContext presets, W×H/Rotate, 0→1 scrub, and 0→1 Sweep. */
export const bindLayoutDogfoodDrawer = (
  rootEl: DogfoodRootLike,
  controller: DisplayMatrixController,
  state: DogfoodDrawerState,
  onRerender: () => void,
): () => void => {
  const toggleOpen = (open: boolean, restoreFocus: boolean): void => {
    state.isOpen = open;
    onRerender();
    if (open) rootEl.querySelector<HTMLElement>('#btn-close-dogfood')?.focus();
    else if (restoreFocus) rootEl.querySelector<HTMLElement>('#btn-layout-dogfood')?.focus();
  };

  rootEl.querySelector('#btn-layout-dogfood')?.addEventListener('click', () => toggleOpen(!state.isOpen, false));
  rootEl.querySelector('#btn-close-dogfood')?.addEventListener('click', () => toggleOpen(false, true));

  rootEl.querySelector('#btn-dogfood-strict')?.addEventListener('click', () => {
    const nextStrict = !controller.getLayout().strictBinding;
    controller.setStrictBinding(nextStrict);
    if (nextStrict) state.activePresetId = null;
    onRerender();
  });

  Array.from(rootEl.querySelectorAll<HTMLButtonElement>('[data-dogfood-preset]')).forEach((btn) => {
    btn.addEventListener('click', () => {
      if (controller.getLayout().strictBinding) return;
      const preset = DOGFOOD_DEVICE_PRESETS.find((p) => p.id === btn.dataset['dogfoodPreset']);
      if (!preset) return;

      state.activePresetId = preset.id;
      state.simWidth = preset.width;
      state.simHeight = preset.height;

      controller.setStrictBinding(false);
      controller.setDeviceContext(preset.deviceContext);
      controller.setSimulatedViewport({ width: preset.width, height: preset.height });
      onRerender();
    });
  });

  const applyCustomDims = (w: number, h: number): void => {
    if (controller.getLayout().strictBinding) return;

    state.activePresetId = null;
    state.simWidth = Math.min(1920, Math.max(320, Math.round(w || 1280)));
    state.simHeight = Math.min(1440, Math.max(360, Math.round(h || 720)));

    controller.setStrictBinding(false);
    controller.setSimulatedViewport({ width: state.simWidth, height: state.simHeight });
    onRerender();
  };

  rootEl.querySelector<HTMLInputElement>('#dogfood-width')?.addEventListener('change', (e) => {
    if (controller.getLayout().strictBinding || !(e.target instanceof HTMLInputElement)) return;
    applyCustomDims(Number(e.target.value), state.simHeight);
  });

  rootEl.querySelector<HTMLInputElement>('#dogfood-height')?.addEventListener('change', (e) => {
    if (controller.getLayout().strictBinding || !(e.target instanceof HTMLInputElement)) return;
    applyCustomDims(state.simWidth, Number(e.target.value));
  });

  rootEl.querySelector('#btn-dogfood-rotate')?.addEventListener('click', () => {
    if (controller.getLayout().strictBinding) return;
    applyCustomDims(state.simHeight, state.simWidth);
  });

  rootEl.querySelector<HTMLInputElement>('#dogfood-scale')?.addEventListener('input', (e) => {
    if (controller.getLayout().strictBinding || !(e.target instanceof HTMLInputElement)) return;
    const scale = Number(e.target.value);
    state.activePresetId = null;
    state.simWidth = scaleToContainerWidth(scale);

    controller.setStrictBinding(false);
    controller.setOverrideMode(null);
    const resolved = controller.setOverrideScale(scale);
    patchDogfoodReadoutsInPlace(rootEl, resolved, state.simWidth);
  });

  rootEl.querySelector('#btn-dogfood-sweep')?.addEventListener('click', () => {
    state.sweepResult = runLiveContainmentSweep(rootEl, controller);
    state.simWidth = scaleToContainerWidth(containerWidthToScale(controller.getLayout().effectiveWidthPx));
    onRerender();
  });

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.isComposing) return;
    if (e.key === 'Escape' && state.isOpen) {
      e.preventDefault();
      toggleOpen(false, true);
      return;
    }
    if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'd' && !isEditableElement(e.target)) {
      e.preventDefault();
      toggleOpen(!state.isOpen, state.isOpen);
    }
  };

  window.addEventListener('keydown', onKeyDown);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
  };
};
