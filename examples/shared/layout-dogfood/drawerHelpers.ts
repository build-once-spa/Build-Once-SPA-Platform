import type { ResolvedDisplayLayout } from '../display-matrix/index.ts';
import type { DogfoodRootLike } from './types.ts';

/** Returns true when keyboard focus is inside a text-editable form control. */
export const isEditableElement = (target: EventTarget | null): boolean => {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
};

/** Updates dogfooding drawer status pills and width readout in-place during slider scrubbing. */
export const patchDogfoodReadoutsInPlace = (
  rootEl: DogfoodRootLike,
  resolved: ResolvedDisplayLayout,
  simWidth: number,
): void => {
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

  Array.from(rootEl.querySelectorAll<HTMLButtonElement>('[data-dogfood-preset]')).forEach((btn) => {
    btn.classList.remove('active');
  });
};
