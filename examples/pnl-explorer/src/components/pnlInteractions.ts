/** Monochrome 1.75px-stroke SVG icons for the Financial PnL Explorer chrome (zero emojis). */
export const PNL_ICONS: Readonly<Record<string, string>> = Object.freeze({
  trend:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>',
  menu:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>',
  close:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  zap:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  check:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  xCircle:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
});

/** Binds roving ArrowLeft/ArrowRight/Home/End keyboard navigation across PnL Explorer tablists. */
export const bindPnlRovingTablists = (
  rootEl: HTMLElement,
  onFocusRestoreSelector: (selector: string) => void,
): void => {
  rootEl.querySelectorAll<HTMLElement>('[role="tablist"]').forEach((tablist) => {
    const tabs = Array.from(tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    if (tabs.length < 2) return;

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
      const target = tabs[nextIdx];
      if (!target) return;

      const region = target.dataset['regionTab'];
      const asset = target.dataset['assetTab'];
      const chart = target.dataset['chartMode'];
      const role = target.dataset['roleTab'];

      const selector = region
        ? `button[data-region-tab="${region}"]`
        : asset
          ? `button[data-asset-tab="${asset}"]`
          : chart
            ? `button[data-chart-mode="${chart}"]`
            : role
              ? `button[data-role-tab="${role}"]`
              : '';

      if (selector) onFocusRestoreSelector(selector);
      target.click();
    });
  });
};

/** Wires the mobile navigation drawer with Escape close and deterministic trigger focus restoration. */
export const bindPnlMobileDrawer = (rootEl: HTMLElement): () => void => {
  const openBtn = rootEl.querySelector<HTMLButtonElement>('#btn-mobile-nav');
  const closeBtn = rootEl.querySelector<HTMLButtonElement>('#btn-close-drawer');
  const drawer = rootEl.querySelector<HTMLElement>('#mobile-nav-drawer');
  const backdrop = rootEl.querySelector<HTMLElement>('#mobile-nav-backdrop');
  if (!openBtn || !drawer || !backdrop) return () => { };

  const setOpen = (open: boolean, restoreFocus: boolean): void => {
    drawer.hidden = !open;
    backdrop.hidden = !open;
    openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) closeBtn?.focus();
    else if (restoreFocus) openBtn.focus();
  };

  openBtn.addEventListener('click', () => setOpen(true, false));
  closeBtn?.addEventListener('click', () => setOpen(false, true));
  backdrop.addEventListener('click', () => setOpen(false, true));
  drawer.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false, false)));

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !drawer.hidden) {
      e.preventDefault();
      setOpen(false, true);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
  };
};
