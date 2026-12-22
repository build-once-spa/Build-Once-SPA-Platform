import type { DisplayMatrixController } from './bindDisplayMatrix.ts';
import { containerWidthToScale, scaleToContainerWidth } from './displayMatrix.ts';
import type { ResolvedDisplayLayout } from './displayMatrixTypes.ts';
import { persistDemoLens } from './heroLens.ts';
import { runLiveContainmentSweep } from './layoutDogfoodSweep.ts';
import { DOGFOOD_DEVICE_PRESETS, type DogfoodDrawerState, type RolePerspectiveId } from './layoutDogfoodTypes.ts';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function patchDogfoodReadoutsInPlace(
  rootEl: HTMLElement,
  resolved: ResolvedDisplayLayout,
  simWidth: number,
): void {
  const setReadout = (key: string, text: string): void => {
    const el = rootEl.querySelector<HTMLElement>(`[data-dogfood-readout="${key}"]`);
    if (el) el.textContent = text;
  };

  setReadout('mode', `mode=${resolved.mode}`);
  setReadout('strict', `strict=${String(resolved.strictBinding)}`);
  setReadout('width', `width=${resolved.effectiveWidthPx}px`);
  setReadout('scale', `scale=${resolved.scale01.toFixed(2)}`);

  const widthInput = rootEl.querySelector<HTMLInputElement>('#dogfood-width');
  if (widthInput) widthInput.value = String(simWidth);

  const strictBtn = rootEl.querySelector<HTMLButtonElement>('#btn-dogfood-strict');
  if (strictBtn) {
    strictBtn.classList.toggle('active', resolved.strictBinding);
    strictBtn.setAttribute('aria-pressed', String(resolved.strictBinding));
    strictBtn.textContent = resolved.strictBinding
      ? 'Strict Binding: ON (Auto ResizeObserver)'
      : 'Strict Binding: OFF (Dogfood Override)';
  }

  rootEl.querySelectorAll<HTMLButtonElement>('[data-dogfood-preset]').forEach((btn) => {
    btn.classList.remove('active');
  });
}

/** Binds Shift+D, Escape, Strict Binding toggle, DeviceContext presets, W×H/Rotate, 0→1 scrub, and 0→1 Sweep. */
export function bindLayoutDogfoodDrawer(
  rootEl: HTMLElement,
  controller: DisplayMatrixController,
  state: DogfoodDrawerState,
  onRerender: () => void,
): () => void {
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

  rootEl.querySelectorAll<HTMLButtonElement>('[data-dogfood-preset]').forEach((btn) => {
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
    if (controller.getLayout().strictBinding) return;
    applyCustomDims(Number((e.target as HTMLInputElement).value), state.simHeight);
  });

  rootEl.querySelector<HTMLInputElement>('#dogfood-height')?.addEventListener('change', (e) => {
    if (controller.getLayout().strictBinding) return;
    applyCustomDims(state.simWidth, Number((e.target as HTMLInputElement).value));
  });

  rootEl.querySelector('#btn-dogfood-rotate')?.addEventListener('click', () => {
    if (controller.getLayout().strictBinding) return;
    applyCustomDims(state.simHeight, state.simWidth);
  });

  rootEl.querySelector<HTMLInputElement>('#dogfood-scale')?.addEventListener('input', (e) => {
    if (controller.getLayout().strictBinding) return;
    const scale = Number((e.target as HTMLInputElement).value);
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
}

/** Binds clicks, `<details>` toggle persistence, and roving keyboard focus for the 6-Role Switcher (`[data-role-tab]`). */
export function bindRolePerspectiveTabs(
  rootEl: HTMLElement,
  onSelect: (id: RolePerspectiveId) => void,
  onFocusRestore?: (selector: string) => void,
  onToggleOpen?: (open: boolean) => void,
): void {
  const disclosure = rootEl.querySelector<HTMLDetailsElement>('#role-perspectives');
  if (disclosure && onToggleOpen) {
    disclosure.addEventListener('toggle', () => {
      onToggleOpen(disclosure.open);
    });
  }

  const validIds: ReadonlySet<string> = new Set([
    'designer',
    'staff',
    'em-pm',
    'cto',
    'founder-ceo',
    'academic-researcher',
  ]);
  const tabs = Array.from(rootEl.querySelectorAll<HTMLButtonElement>('[data-role-tab]'));

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset['roleTab'] ?? '';
      if (validIds.has(id)) {
        if (disclosure && onToggleOpen) onToggleOpen(disclosure.open);
        persistDemoLens(id as RolePerspectiveId);
        onSelect(id as RolePerspectiveId);
      }
    });
  });

  const tablist = tabs[0]?.closest<HTMLElement>('[role="tablist"]');
  if (!tablist || tabs.length < 2) return;

  tablist.addEventListener('keydown', (e: KeyboardEvent) => {
    const idx = tabs.indexOf(e.target as HTMLButtonElement);
    if (idx < 0) return;

    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx < 0) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    const target = tabs[nextIdx];
    const id = target?.dataset['roleTab'];
    if (target && id && validIds.has(id)) {
      if (disclosure && onToggleOpen) onToggleOpen(disclosure.open);
      onFocusRestore?.(`button[data-role-tab="${id}"]`);
      persistDemoLens(id as RolePerspectiveId);
      onSelect(id as RolePerspectiveId);
    }
  });
}
