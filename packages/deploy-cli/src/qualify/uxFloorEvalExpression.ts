import type { QualifyRouteStateProbe } from './types.ts';

/** Builds a zero-dependency browser JS evaluation expression collecting `UxFloorDomSnapshot`. */
export const buildUxFloorEvalExpression = (options: {
  readonly minTargetPx: number;
  readonly minProseCh?: number;
  readonly maxProseCh?: number;
  readonly stateProbes?: readonly QualifyRouteStateProbe[];
}): string => {
  const minTarget = options.minTargetPx;
  const minCh = options.minProseCh ?? 50;
  const maxCh = options.maxProseCh ?? 75;
  const probesJson = JSON.stringify(options.stateProbes ?? []);

  return `(() => {
    const collectAll = (root, selector) => {
      const out = Array.from(root.querySelectorAll(selector));
      const all = root.querySelectorAll('*');
      for (let i = 0; i < all.length; i += 1) {
        if (all[i].shadowRoot) out.push(...collectAll(all[i].shadowRoot, selector));
      }
      return out;
    };
    const isVis = (el) => {
      const s = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return !el.hidden && s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
    };
    const selOf = (el, i) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '[' + i + ']';
    const hasMainLandmark = collectAll(document, 'main, [role="main"]').length > 0;
    const hasSkipLink = collectAll(document, 'a[href^="#"], [data-skip-link]').length > 0;
    const hasActiveNavOrLiveRegion = collectAll(document, '[aria-live], [aria-current], nav .active, [role="status"]').length > 0;
    const interactive = collectAll(document, 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"]');
    const unlabeledSelectors = [];
    const focusTrapSelectors = [];
    const undersizedTargets = [];
    interactive.forEach((el, i) => {
      if (!isVis(el)) return;
      const s = selOf(el, i);
      const label = (el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('alt') || el.textContent || '').trim();
      const hasLabelledBy = Boolean(el.getAttribute('aria-labelledby'));
      const rootNode = el.getRootNode ? el.getRootNode() : document;
      const hasForLabel = el.id ? Boolean((rootNode.querySelector ? rootNode : document).querySelector('label[for="' + el.id + '"]')) : false;
      if (!label && !hasLabelledBy && !hasForLabel) unlabeledSelectors.push(s);
      const tabIdx = el.getAttribute('tabindex');
      if (tabIdx !== null && Number(tabIdx) > 0) focusTrapSelectors.push(s);
      const r = el.getBoundingClientRect();
      const cs = window.getComputedStyle(el);
      const isFocused = el === document.activeElement || el === rootNode.activeElement;
      const isOffscreenSkipOrSrOnly = !isFocused && (el.matches('.skip-link, [data-skip-link], .sr-only') || r.bottom <= 0 || r.right <= 0);
      const isInlineProseLink = el.tagName === 'A' && cs.display === 'inline' && Boolean(el.closest('p, li, dd, blockquote'));
      if (!isOffscreenSkipOrSrOnly && !isInlineProseLink && (r.width < ${minTarget} || r.height < ${minTarget})) {
        undersizedTargets.push({ selector: s, width: Math.round(r.width), height: Math.round(r.height) });
      }
    });
    const bodyFontPx = document.body ? parseFloat(window.getComputedStyle(document.body).fontSize) || 0 : 0;
    const proseOutOfBounds = [];
    const enforceMinCh = window.innerWidth >= 640;
    collectAll(document, 'p, article p').forEach((el, i) => {
      if (!isVis(el) || (el.textContent || '').trim().length < 80) return;
      const fs = parseFloat(window.getComputedStyle(el).fontSize) || bodyFontPx || 16;
      const approxCh = Math.round(el.getBoundingClientRect().width / (fs * 0.5));
      if ((enforceMinCh && approxCh < ${minCh}) || approxCh > ${maxCh}) proseOutOfBounds.push({ selector: selOf(el, i), approxCh });
    });
    const docEl = document.documentElement;
    const horizontalOverflowPx = docEl ? Math.max(0, docEl.scrollWidth - docEl.clientWidth) : 0;
    const missingStates = (${probesJson}).filter((p) => collectAll(document, p.selector).length === 0).map((p) => p.state);
    return { hasMainLandmark, hasSkipLink, hasActiveNavOrLiveRegion, unlabeledSelectors, focusTrapSelectors, undersizedTargets, bodyFontPx, proseOutOfBounds, horizontalOverflowPx, missingStates };
  })()`;
};
