/** Monochrome 1.75px-stroke SVG icons for the Bio-Imaging & 2-Bit Genetic Codec Workbench (zero emojis). */
export const BIO_ICONS: Readonly<Record<string, string>> = Object.freeze({
  dna: '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 15c6.667-6 13.333 0 20-6"/><path d="M9 22c1.798-1.998 2.518-3.995 2.807-5.993"/><path d="M15 2c-1.798 1.998-2.518 3.995-2.807 5.993"/><path d="M17 6l-2.5-2.5"/><path d="M14 8l-1-1"/><path d="M7 18l2.5 2.5"/><path d="M3.5 14.5l.5.5"/><path d="M20 9l.5.5"/><path d="M6.5 12.5l1 1"/><path d="M16.5 10.5l1 1"/><path d="M10 16l1.5 1.5"/></svg>',
  zap: '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  menu: '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
  close: '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  check: '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  xCircle: '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
  sliders: '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>',
  play: '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
});

/** Binds roving ArrowLeft/ArrowRight/Home/End keyboard navigation across all bio workbench tablists. */
export const bindBioRovingTablists = (
  rootEl: HTMLElement,
  onFocusRestore: (selector: string) => void,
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

      if (target.dataset['lutMode']) onFocusRestore(`button[data-lut-mode="${target.dataset['lutMode']}"]`);
      else if (target.dataset['mutationPreset']) onFocusRestore(`button[data-mutation-preset="${target.dataset['mutationPreset']}"]`);
      else if (target.dataset['roleTab']) onFocusRestore(`button[data-role-tab="${target.dataset['roleTab']}"]`);

      target.click();
    });
  });
};

/** Binds the mobile navigation drawer with backdrop click and Escape-to-close focus restoration. */
export const bindBioMobileDrawer = (rootEl: HTMLElement): () => void => {
  const openBtn = rootEl.querySelector<HTMLButtonElement>('#btn-mobile-nav');
  const closeBtn = rootEl.querySelector<HTMLButtonElement>('#btn-close-drawer');
  const drawer = rootEl.querySelector<HTMLElement>('#mobile-nav-drawer');
  const backdrop = rootEl.querySelector<HTMLElement>('#mobile-nav-backdrop');
  if (!openBtn || !drawer || !backdrop) return () => { };

  const setOpen = (open: boolean, restoreFocus: boolean): void => {
    drawer.hidden = !open;
    backdrop.hidden = !open;
    openBtn.setAttribute('aria-expanded', String(open));
    if (open) closeBtn?.focus();
    else if (restoreFocus) openBtn.focus();
  };

  openBtn.addEventListener('click', () => setOpen(Boolean(drawer.hidden), false));
  closeBtn?.addEventListener('click', () => setOpen(false, true));
  backdrop.addEventListener('click', () => setOpen(false, true));
  drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false, false)));

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !drawer.hidden) {
      e.preventDefault();
      setOpen(false, true);
    }
  };

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
};
