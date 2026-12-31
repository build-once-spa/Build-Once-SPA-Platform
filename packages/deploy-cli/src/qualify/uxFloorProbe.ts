import type { BoxContainmentReport } from '../browser/boxContainmentProbe.ts';
import type { HydrationStabilityReport } from '../browser/hydrationStabilityProbe.ts';
import type {
  QualifyRouteStateProbe, QualifyStateKind, QualifyThresholds, UxFloorMetrics, UxFloorViolation,
} from './types.ts';

/** Raw DOM usability and ergonomics snapshot collected inside the browser. */
export interface UxFloorDomSnapshot {
  readonly hasMainLandmark: boolean; readonly hasSkipLink: boolean; readonly hasActiveNavOrLiveRegion: boolean;
  readonly unlabeledSelectors: readonly string[]; readonly focusTrapSelectors: readonly string[];
  readonly undersizedTargets: readonly { readonly selector: string; readonly width: number; readonly height: number }[];
  readonly bodyFontPx: number;
  readonly proseOutOfBounds: readonly { readonly selector: string; readonly approxCh: number }[];
  readonly horizontalOverflowPx: number; readonly missingStates: readonly QualifyStateKind[];
}

/** Input bundle evaluated by `evaluateUxFloorMetrics`. */
export interface EvaluateUxFloorInput {
  readonly dom: UxFloorDomSnapshot; readonly boxReport: BoxContainmentReport;
  readonly hydrationReport: HydrationStabilityReport; readonly inputFeedbackMs: number | null;
  readonly routeTransitionMs: number; readonly consoleErrorCount: number;
  readonly pageErrorCount: number; readonly httpErrorCount: number;
  readonly minTargetPx: number; readonly thresholds: QualifyThresholds;
}

/** Builds a zero-dependency browser JS evaluation expression collecting `UxFloorDomSnapshot`. */
export const buildUxFloorEvalExpression = (options: {
  readonly minTargetPx: number; readonly minProseCh?: number;
  readonly maxProseCh?: number; readonly stateProbes?: readonly QualifyRouteStateProbe[];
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

const pushUsabilityViolations = (dom: UxFloorDomSnapshot, out: UxFloorViolation[]): void => {
  if (!dom.hasMainLandmark) out.push({ category: 'usability', code: 'missing-main-landmark', detail: 'Missing <main> or [role="main"] landmark.' });
  if (!dom.hasSkipLink) out.push({ category: 'usability', code: 'missing-skip-link', detail: 'Missing skip-to-content anchor link.' });
  if (!dom.hasActiveNavOrLiveRegion) out.push({ category: 'usability', code: 'missing-status-indicator', detail: 'Missing visible active nav or aria-live/status indicator.' });

  for (const selector of dom.unlabeledSelectors) out.push({ category: 'usability', code: 'unlabeled-control', selector, detail: `Interactive control "${selector}" lacks an accessible name.` });
  for (const selector of dom.focusTrapSelectors) out.push({ category: 'usability', code: 'positive-tabindex', selector, detail: `Element "${selector}" uses positive tabindex.` });
};

/** Evaluates DOM, containment, hydration, performance, and runtime signals against thresholds. */
export const evaluateUxFloorMetrics = (
  input: EvaluateUxFloorInput,
): { readonly metrics: UxFloorMetrics; readonly violations: readonly UxFloorViolation[] } => {
  const { dom, thresholds } = input;
  const violations: UxFloorViolation[] = [];

  pushUsabilityViolations(dom, violations);

  for (const t of dom.undersizedTargets) violations.push({ category: 'ergonomics', code: 'undersized-target', selector: t.selector, detail: `Target "${t.selector}" (${t.width}x${t.height}px) is below ${input.minTargetPx}px.` });
  if (dom.bodyFontPx > 0 && dom.bodyFontPx < thresholds.minBodyFontPx) violations.push({ category: 'ergonomics', code: 'small-body-font', detail: `Body font-size (${dom.bodyFontPx}px) is below ${thresholds.minBodyFontPx}px.` });
  for (const p of dom.proseOutOfBounds) violations.push({ category: 'ergonomics', code: 'prose-measure', selector: p.selector, detail: `Prose "${p.selector}" (~${p.approxCh}ch) outside ${thresholds.minProseCh}-${thresholds.maxProseCh}ch.` });

  if (dom.horizontalOverflowPx > thresholds.maxHorizontalOverflowPx) violations.push({ category: 'containment', code: 'horizontal-overflow', detail: `Horizontal overflow ${dom.horizontalOverflowPx}px exceeds ${thresholds.maxHorizontalOverflowPx}px.` });
  for (const v of input.boxReport.violations) violations.push({ category: 'containment', code: v.kind, selector: v.selector, detail: v.detail });
  for (const v of input.hydrationReport.violations) {
    if (v.kind === 'empty-overlay' && !thresholds.requireEmptyOverlayZero) continue;
    violations.push({ category: 'hydration', code: v.kind, ...(v.selector ? { selector: v.selector } : {}), detail: v.detail });
  }

  if (input.inputFeedbackMs !== null && input.inputFeedbackMs > thresholds.maxInputFeedbackMs) violations.push({ category: 'performance', code: 'slow-input-feedback', detail: `Click-to-paint (${input.inputFeedbackMs}ms) exceeds ${thresholds.maxInputFeedbackMs}ms.` });
  if (input.routeTransitionMs > thresholds.maxRouteTransitionMs) violations.push({ category: 'performance', code: 'slow-route-transition', detail: `Route transition (${input.routeTransitionMs}ms) exceeds ${thresholds.maxRouteTransitionMs}ms.` });

  if (thresholds.requireZeroConsoleErrors && (input.consoleErrorCount > 0 || input.pageErrorCount > 0)) violations.push({ category: 'runtime', code: 'console-or-page-errors', detail: `Observed ${input.consoleErrorCount} console error(s) and ${input.pageErrorCount} page error(s).` });
  if (thresholds.requireZeroHttpErrors && input.httpErrorCount > 0) violations.push({ category: 'runtime', code: 'http-errors', detail: `Observed ${input.httpErrorCount} failed HTTP response(s).` });
  for (const state of dom.missingStates) violations.push({ category: 'state', code: 'missing-state-probe', detail: `Declared UI state "${state}" selector not found.` });

  return {
    metrics: {
      hasMainLandmark: dom.hasMainLandmark, hasSkipLink: dom.hasSkipLink, hasActiveNavOrLiveRegion: dom.hasActiveNavOrLiveRegion,
      unlabeledInteractiveCount: dom.unlabeledSelectors.length, focusTrapCount: dom.focusTrapSelectors.length,
      undersizedTargetCount: dom.undersizedTargets.length, bodyFontPx: dom.bodyFontPx,
      proseOutOfBoundsCount: dom.proseOutOfBounds.length, horizontalOverflowPx: dom.horizontalOverflowPx,
      cls: input.hydrationReport.cls, footerJumpPx: input.hydrationReport.footerJumpPx,
      emptyOverlayViolations: input.hydrationReport.emptyOverlayViolations,
      inputFeedbackMs: input.inputFeedbackMs, routeTransitionMs: input.routeTransitionMs,
      consoleErrorCount: input.consoleErrorCount, pageErrorCount: input.pageErrorCount,
      httpErrorCount: input.httpErrorCount, missingStates: dom.missingStates,
    },
    violations,
  };
};
