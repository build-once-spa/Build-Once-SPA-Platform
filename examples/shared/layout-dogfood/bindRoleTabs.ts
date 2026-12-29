import { persistDemoLens } from '../persona-lens/heroLens.ts';
import { parseRolePerspectiveId } from './presets.ts';
import type { DogfoodRootLike, RolePerspectiveId } from './types.ts';

/** Binds clicks, `<details>` toggle persistence, and roving keyboard focus for the 6-Role Switcher (`[data-role-tab]`). */
export const bindRolePerspectiveTabs = (
  rootEl: DogfoodRootLike,
  onSelect: (id: RolePerspectiveId) => void,
  onFocusRestore?: (selector: string) => void,
  onToggleOpen?: (open: boolean) => void,
): void => {
  const disclosure = rootEl.querySelector<HTMLDetailsElement>('#role-perspectives');
  if (disclosure && onToggleOpen) {
    disclosure.addEventListener('toggle', () => {
      onToggleOpen(disclosure.open);
    });
  }

  const tabs = Array.from(rootEl.querySelectorAll<HTMLButtonElement>('[data-role-tab]'));

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = parseRolePerspectiveId(btn.dataset['roleTab']);
      if (id) {
        if (disclosure && onToggleOpen) onToggleOpen(disclosure.open);
        persistDemoLens(id);
        onSelect(id);
      }
    });
  });

  const tablist = tabs[0]?.closest<HTMLElement>('[role="tablist"]');
  if (!tablist || tabs.length < 2) return;

  tablist.addEventListener('keydown', (e: KeyboardEvent) => {
    if (!(e.target instanceof HTMLButtonElement)) return;
    const idx = tabs.indexOf(e.target);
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
    const id = parseRolePerspectiveId(target?.dataset['roleTab']);
    if (target && id) {
      if (disclosure && onToggleOpen) onToggleOpen(disclosure.open);
      onFocusRestore?.(`button[data-role-tab="${id}"]`);
      persistDemoLens(id);
      onSelect(id);
    }
  });
};
