import type { RolePerspectiveId, RolePerspectiveTab } from './layoutDogfood/index.ts';

/** Browser localStorage key persisting the selected stakeholder persona lens across demos. */
export const DEMO_LENS_STORAGE_KEY = 'bos-demo-lens';

const LENS_ALIASES: Readonly<Record<string, RolePerspectiveId>> = Object.freeze({
  designer: 'designer',
  staff: 'staff',
  engineer: 'staff',
  'em-pm': 'em-pm',
  pm: 'em-pm',
  cto: 'cto',
  'founder-ceo': 'founder-ceo',
  founder: 'founder-ceo',
  'academic-researcher': 'academic-researcher',
  researcher: 'academic-researcher',
});

function escapeLensHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Normalizes a URL query or storage lens token (including friendly aliases) to a valid RolePerspectiveId. */
export function parseLensParam(raw: string | null | undefined): RolePerspectiveId | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  return LENS_ALIASES[key] ?? null;
}

/** Resolves the initial persona lens from `?lens=<id>`, then `localStorage`, defaulting to `'staff'`. */
export function resolveInitialDemoLens(search?: string): RolePerspectiveId {
  const queryText = search ?? (typeof location !== 'undefined' ? location.search : '');
  if (queryText) {
    const params = new URLSearchParams(queryText.startsWith('?') ? queryText.slice(1) : queryText);
    const fromQuery = parseLensParam(params.get('lens'));
    if (fromQuery) return fromQuery;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const fromStorage = parseLensParam(localStorage.getItem(DEMO_LENS_STORAGE_KEY));
      if (fromStorage) return fromStorage;
    }
  } catch {
    return 'staff';
  }

  return 'staff';
}

/** Persists the active persona lens to `localStorage` and updates `?lens=<id>` via `history.replaceState`. */
export function persistDemoLens(role: RolePerspectiveId): void {
  let stored = false;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DEMO_LENS_STORAGE_KEY, role);
      stored = true;
    }
  } catch {
    stored = false;
  }

  if (typeof window === 'undefined' || typeof history === 'undefined' || typeof history.replaceState !== 'function') {
    return;
  }

  try {
    const url = new URL(window.location.href);
    url.searchParams.set('lens', role);
    history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    if (!stored) return;
  }
}

/** Renders the whisper-quiet single-row `Viewing as:` hero lens switcher + 1-sentence role callout. */
export function renderHeroLensStrip(
  tabs: ReadonlyArray<RolePerspectiveTab>,
  activeId: RolePerspectiveId,
): string {
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  if (!active) return '';

  return `
    <section class="hero-lens-strip" aria-label="Stakeholder Persona Lens">
      <div class="hero-lens-row">
        <span class="hero-lens-label">Viewing as:</span>
        <div class="hero-lens-pills" role="tablist" aria-label="Quick Stakeholder Lens Switcher">
          ${tabs.map((tab) => {
            const on = tab.id === active.id;
            return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="hero-lens-btn${on ? ' active' : ''}" data-hero-lens-tab="${escapeLensHtml(tab.id)}">${escapeLensHtml(tab.label)}</button>`;
          }).join('')}
        </div>
      </div>
      <p class="hero-lens-callout" id="hero-lens-callout" aria-live="polite">
        <strong>Why this matters to a ${escapeLensHtml(active.label)}:</strong> ${escapeLensHtml(active.headline)}
      </p>
    </section>`;
}

/** Binds click and roving ArrowLeft/ArrowRight/Home/End navigation for `[data-hero-lens-tab]`. */
export function bindHeroLensStrip(
  rootEl: HTMLElement,
  onSelect: (id: RolePerspectiveId) => void,
  onFocusRestore?: (selector: string) => void,
): void {
  const tabs = Array.from(rootEl.querySelectorAll<HTMLButtonElement>('[data-hero-lens-tab]'));
  if (tabs.length === 0) return;

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const parsed = parseLensParam(btn.dataset['heroLensTab']);
      if (!parsed) return;
      persistDemoLens(parsed);
      onSelect(parsed);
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
    const parsed = parseLensParam(target?.dataset['heroLensTab']);
    if (!target || !parsed) return;

    onFocusRestore?.(`button[data-hero-lens-tab="${parsed}"]`);
    persistDemoLens(parsed);
    onSelect(parsed);
  });
}
