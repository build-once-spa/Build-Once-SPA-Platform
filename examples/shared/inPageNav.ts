/** Minimal structural element shape for in-page section targets and drawers. */
export interface InPageNavElementLike {
  readonly tagName?: string;
  hidden?: boolean | string;
  open?: boolean;
  readonly parentElement?: InPageNavElementLike | null;
  scrollIntoView?(options?: ScrollIntoViewOptions): void;
  focus?(options?: FocusOptions): void;
  hasAttribute?(name: string): boolean;
  setAttribute?(name: string, value: string): void;
}

/** Minimal structural anchor shape for in-page `#section` links. */
export interface InPageNavAnchorLike {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  addEventListener(type: 'click', listener: (event: { preventDefault(): void }) => void): void;
  readonly classList: { toggle(name: string, force?: boolean): void };
}

/** Minimal structural DOM root required by `bindInPageSectionNav`. */
export interface InPageNavRootLike {
  querySelector(selector: string): InPageNavElementLike | null;
  querySelectorAll(selector: string): Iterable<InPageNavAnchorLike>;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function escapeIdSelector(id: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(id);
  }
  return id.replace(/([^\w-])/g, '\\$1');
}

function closeMobileNavIfOpen(rootEl: InPageNavRootLike): void {
  const drawer = rootEl.querySelector('#mobile-nav-drawer');
  if (!drawer || drawer.hidden) return;

  drawer.hidden = true;
  const backdrop = rootEl.querySelector('#mobile-nav-backdrop');
  if (backdrop) backdrop.hidden = true;

  const toggle = rootEl.querySelector('#btn-mobile-nav');
  toggle?.setAttribute?.('aria-expanded', 'false');
}

function openAncestorDetails(target: InPageNavElementLike): void {
  if (target.tagName?.toLowerCase() === 'details') {
    target.open = true;
  }

  let parent = target.parentElement ?? null;
  while (parent) {
    if (parent.tagName?.toLowerCase() === 'details') {
      parent.open = true;
    }
    parent = parent.parentElement ?? null;
  }
}

function syncActiveNavState(rootEl: InPageNavRootLike, activeHash: string): void {
  const navLinks = Array.from(
    rootEl.querySelectorAll('.topbar .topnav a[href^="#"], .mobile-drawer a[href^="#"]'),
  );

  navLinks.forEach((link) => {
    const matches = link.getAttribute('href') === activeHash;
    link.classList.toggle('active', matches);
    if (matches) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

/**
 * Intercepts in-page `#section` links inside `.topbar`, `.mobile-drawer`, and `.pass-banner`
 * so `<base href>` + `history.pushState()` subpath mounts never navigate away from the live SPA.
 */
export function bindInPageSectionNav(rootEl: InPageNavRootLike): void {
  const links = Array.from(
    rootEl.querySelectorAll(
      '.topbar a[href^="#"], .mobile-drawer a[href^="#"], .pass-banner a[href^="#"]',
    ),
  );

  links.forEach((link) => {
    link.addEventListener('click', (event) => {
      const href = link.getAttribute('href') ?? '';
      if (!href.startsWith('#') || href.length < 2) return;

      event.preventDefault();
      closeMobileNavIfOpen(rootEl);

      const targetId = href.slice(1);
      const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';

      if (targetId === 'top') {
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo({ top: 0, behavior });
        }
        syncActiveNavState(rootEl, '');
        return;
      }

      const target =
        rootEl.querySelector(`#${escapeIdSelector(targetId)}`) ??
        (typeof document !== 'undefined' ? document.getElementById(targetId) : null);
      if (!target) return;

      openAncestorDetails(target);
      target.scrollIntoView?.({ behavior, block: 'start' });
      if (!target.hasAttribute?.('tabindex')) {
        target.setAttribute?.('tabindex', '-1');
      }
      target.focus?.({ preventScroll: true });

      syncActiveNavState(rootEl, href);
    });
  });
}
