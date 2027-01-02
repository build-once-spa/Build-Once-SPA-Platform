/** Monochrome 1.75px-stroke SVG icons for Clinical Portal chrome (zero emojis). */
export const PORTAL_ICONS: Readonly<Record<string, string>> = Object.freeze({
  shield:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  menu:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>',
  close:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  refresh:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>',
  play:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
  check:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  xCircle:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
  plus:
    '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
});

import { computePortalCostEstimate, formatPrivateEdgeCost } from '../shared/data/portalData.ts';

/** Mutable slider state shared between portalApp and the Private AWS cost calculator. */
export interface PortalCalcState {
  calcTenants: number;
  calcSeats: number;
}

/** Binds roving ArrowLeft/ArrowRight/Home/End keyboard navigation to all `[role="tablist"]` containers. */
export const bindRovingTablists = (
  rootEl: HTMLElement,
  onFocusRestoreSelector: (selector: string) => void,
): void => {
  rootEl.querySelectorAll<HTMLElement>('[role="tablist"]').forEach((tablist) => {
    const tabs = Array.from(tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    if (tabs.length < 2 || tabs[0]?.dataset['roleTab']) return;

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

      const mountId = target.dataset['mountId'];
      const abacView = target.dataset['abacView'];
      const selector = mountId
        ? `button[data-mount-id="${mountId}"]`
        : abacView
          ? `button[data-abac-view="${abacView}"]`
          : '';
      if (selector) onFocusRestoreSelector(selector);
      target.click();
    });
  });
};

/** Wires the mobile navigation drawer with Escape close and deterministic trigger focus restoration. */
export const bindMobileDrawer = (rootEl: HTMLElement): () => void => {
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

/** Wires the Private AWS vs. Enterprise PaaS cost calculator range sliders. */
export const bindPortalCalculator = (rootEl: HTMLElement, state: PortalCalcState): void => {
  const recalc = (): void => {
    const estimate = computePortalCostEstimate(state.calcTenants, state.calcSeats);
    const set = (id: string, txt: string): void => {
      const el = rootEl.querySelector(id);
      if (el) el.textContent = txt;
    };

    set('#p-tenants-val', String(state.calcTenants));
    set('#p-seats-val', String(state.calcSeats));
    set('#p-paas', `$${estimate.paasAnnual.toLocaleString()}/yr`);
    set('#p-aws', formatPrivateEdgeCost(estimate));
    set('#p-save', `$${estimate.netSavings.toLocaleString()}/yr kept in-account`);

    rootEl.querySelector('#p-tenants')?.setAttribute('aria-valuetext', `${state.calcTenants} hospitals or enclaves (range 1 to 15)`);
    rootEl.querySelector('#p-seats')?.setAttribute('aria-valuetext', `${state.calcSeats} engineering seats (range 3 to 40)`);
  };

  rootEl.querySelector('#p-tenants')?.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    state.calcTenants = Number(e.target.value) || 4;
    recalc();
  });
  rootEl.querySelector('#p-seats')?.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    state.calcSeats = Number(e.target.value) || 10;
    recalc();
  });
};
