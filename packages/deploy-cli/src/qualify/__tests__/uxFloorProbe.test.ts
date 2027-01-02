import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_QUALIFY_THRESHOLDS } from '../qualifyDefaults.ts';
import { buildUxFloorEvalExpression, evaluateUxFloorMetrics, type UxFloorDomSnapshot } from '../uxFloorProbe.ts';

const cleanDom: UxFloorDomSnapshot = {
  hasMainLandmark: true,
  hasSkipLink: true,
  hasActiveNavOrLiveRegion: true,
  unlabeledSelectors: [],
  focusTrapSelectors: [],
  undersizedTargets: [],
  bodyFontPx: 16,
  proseOutOfBounds: [],
  horizontalOverflowPx: 0,
  missingStates: [],
};

const cleanBox = {
  ok: true,
  checkedCount: 4,
  viewport: { width: 1280, height: 800, documentScrollWidth: 1280 },
  violations: [],
};

const cleanHydration = {
  ok: true,
  cls: 0.01,
  emptyOverlayViolations: 0,
  footerJumpPx: 0,
  violations: [],
};

describe('uxFloorProbe', () => {
  it('passes when all usability, ergonomics, containment, hydration, and runtime signals meet floor', () => {
    const result = evaluateUxFloorMetrics({
      dom: cleanDom,
      boxReport: cleanBox,
      hydrationReport: cleanHydration,
      inputFeedbackMs: 32,
      routeTransitionMs: 240,
      consoleErrorCount: 0,
      pageErrorCount: 0,
      httpErrorCount: 0,
      minTargetPx: 24,
      thresholds: DEFAULT_QUALIFY_THRESHOLDS,
    });

    assert.equal(result.violations.length, 0);
    assert.equal(result.metrics.cls, 0.01);
    assert.equal(result.metrics.inputFeedbackMs, 32);
  });

  it('flags usability, ergonomics, performance, runtime, and state violations', () => {
    const result = evaluateUxFloorMetrics({
      dom: {
        hasMainLandmark: false,
        hasSkipLink: false,
        hasActiveNavOrLiveRegion: false,
        unlabeledSelectors: ['button[0]'],
        focusTrapSelectors: ['a[1]'],
        undersizedTargets: [{ selector: 'button[0]', width: 18, height: 18 }],
        bodyFontPx: 13,
        proseOutOfBounds: [{ selector: 'p[0]', approxCh: 110 }],
        horizontalOverflowPx: 24,
        missingStates: ['empty', 'error'],
      },
      boxReport: {
        ok: false,
        checkedCount: 1,
        viewport: { width: 390, height: 844, documentScrollWidth: 414 },
        violations: [{
          selector: 'div#card[0]',
          kind: 'viewport-overflow',
          detail: 'Overflows right edge.',
        }],
      },
      hydrationReport: {
        ok: false,
        cls: 0.12,
        emptyOverlayViolations: 1,
        footerJumpPx: 150,
        violations: [
          { kind: 'cls-exceeded', detail: 'CLS 0.12 > 0.05' },
          { kind: 'empty-overlay', selector: 'sbc-tour-overlay[0]', detail: 'Empty overlay' },
        ],
      },
      inputFeedbackMs: 140,
      routeTransitionMs: 1400,
      consoleErrorCount: 2,
      pageErrorCount: 1,
      httpErrorCount: 1,
      minTargetPx: 44,
      thresholds: DEFAULT_QUALIFY_THRESHOLDS,
    });

    const codes = new Set(result.violations.map((v) => v.code));
    assert.ok(codes.has('missing-main-landmark'));
    assert.ok(codes.has('missing-skip-link'));
    assert.ok(codes.has('missing-status-indicator'));
    assert.ok(codes.has('unlabeled-control'));
    assert.ok(codes.has('positive-tabindex'));
    assert.ok(codes.has('undersized-target'));
    assert.ok(codes.has('small-body-font'));
    assert.ok(codes.has('prose-measure'));
    assert.ok(codes.has('horizontal-overflow'));
    assert.ok(codes.has('viewport-overflow'));
    assert.ok(codes.has('cls-exceeded'));
    assert.ok(codes.has('empty-overlay'));
    assert.ok(codes.has('slow-input-feedback'));
    assert.ok(codes.has('slow-route-transition'));
    assert.ok(codes.has('console-or-page-errors'));
    assert.ok(codes.has('http-errors'));
    assert.ok(codes.has('missing-state-probe'));
  });

  it('builds a valid self-invoking browser evaluation expression', () => {
    const expr = buildUxFloorEvalExpression({
      minTargetPx: 44,
      stateProbes: [{ state: 'empty', selector: '[data-state="empty"]' }],
    });
    assert.ok(expr.startsWith('(() => {'));
    assert.ok(expr.includes('44'));
    assert.ok(expr.includes('[data-state=\\"empty\\"]'));
  });

  it('eval expression traverses open Shadow DOM, honors WCAG 2.5.8 inline exception, and skips off-screen skip-links', () => {
    interface MockEl {
      tagName: string;
      id: string;
      hidden: boolean;
      textContent: string;
      shadowRoot?: MockRoot | undefined;
      _attrs: Record<string, string>;
      _cls: string[];
      _display: string;
      _rect: { left: number; top: number; right: number; bottom: number; width: number; height: number };
      _closestTags: string[];
      _rootNode?: MockRoot | undefined;
      getAttribute: (k: string) => string | null;
      getBoundingClientRect: () => MockEl['_rect'];
      matches: (s: string) => boolean;
      closest: (s: string) => MockEl | null;
      getRootNode: () => MockRoot;
    }
    interface MockRoot {
      activeElement: MockEl | null;
      querySelector: (sel: string) => MockEl | null;
      querySelectorAll: (sel: string) => MockEl[];
    }

    const mkEl = (opts: {
      tagName: string; id?: string; text?: string; display?: string;
      w: number; h: number; left?: number; top?: number;
      cls?: string[]; attrs?: Record<string, string>; closestTags?: string[];
      shadowRoot?: MockRoot;
    }): MockEl => {
      const left = opts.left ?? 10;
      const top = opts.top ?? 10;
      const el: MockEl = {
        tagName: opts.tagName,
        id: opts.id ?? '',
        hidden: false,
        textContent: opts.text ?? 'Label',
        shadowRoot: opts.shadowRoot,
        _attrs: opts.attrs ?? {},
        _cls: opts.cls ?? [],
        _display: opts.display ?? 'block',
        _rect: {
          left,
          top,
          right: left + opts.w,
          bottom: top + opts.h,
          width: opts.w,
          height: opts.h,
        },
        _closestTags: opts.closestTags ?? [],
        getAttribute: (k) => el._attrs[k] ?? null,
        getBoundingClientRect: () => el._rect,
        matches: (s) => el._cls.some((c) => s.includes(c)),
        closest: (s) => (el._closestTags.some((t) => s.includes(t)) ? el : null),
        getRootNode: () => el._rootNode ?? doc,
      };
      return el;
    };

    const shadowNavLink = mkEl({
      tagName: 'A',
      id: 'nav-home',
      text: 'Home',
      display: 'block',
      w: 20,
      h: 20,
      attrs: { 'aria-current': 'page' },
    });
    const shadowMain = mkEl({
      tagName: 'MAIN',
      id: 'shadow-main',
      w: 800,
      h: 600,
    });
    const shadowRoot: MockRoot = {
      activeElement: null,
      querySelector: (sel) => (sel.includes('label[for=') ? null : null),
      querySelectorAll: (sel) => {
        if (sel === '*') return [shadowMain, shadowNavLink];
        if (sel.includes('main')) return [shadowMain];
        if (sel.includes('aria-current')) return [shadowNavLink];
        if (sel.includes('button')) return [shadowNavLink];
        return [];
      },
    };
    shadowMain._rootNode = shadowRoot;
    shadowNavLink._rootNode = shadowRoot;

    const hostEl = mkEl({
      tagName: 'SBC-SIDE-NAV',
      w: 240,
      h: 600,
      shadowRoot,
    });
    const skipLink = mkEl({
      tagName: 'A',
      id: 'skip',
      text: 'Skip to content',
      cls: ['.skip-link'],
      w: 120,
      h: 1,
      top: -100,
      attrs: { href: '#main' },
    });
    const inlineProseLink = mkEl({
      tagName: 'A',
      id: 'prose-link',
      text: 'read more',
      display: 'inline',
      w: 60,
      h: 18,
      closestTags: ['p'],
    });
    const standaloneBtn = mkEl({
      tagName: 'BUTTON',
      id: 'tiny-btn',
      text: 'X',
      display: 'inline-block',
      w: 20,
      h: 20,
    });

    const doc: MockRoot & { body: MockEl; documentElement: { scrollWidth: number; clientWidth: number } } = {
      activeElement: null,
      body: mkEl({ tagName: 'BODY', w: 1280, h: 800 }),
      documentElement: { scrollWidth: 1280, clientWidth: 1280 },
      querySelector: () => null,
      querySelectorAll: (sel) => {
        if (sel === '*') return [hostEl, skipLink, inlineProseLink, standaloneBtn];
        if (sel.includes('a[href^="#"]')) return [skipLink];
        if (sel.includes('button')) return [skipLink, inlineProseLink, standaloneBtn];
        return [];
      },
    };

    const expr = buildUxFloorEvalExpression({ minTargetPx: 24 });
    const run = new Function('window', 'document', `return ${expr}`) as (w: unknown, d: unknown) => UxFloorDomSnapshot;
    const snap = run(
      {
        innerWidth: 1280,
        getComputedStyle: (el: MockEl) => ({
          display: el._display,
          visibility: 'visible',
          fontSize: '16px',
        }),
      },
      doc,
    );

    assert.equal(snap.hasMainLandmark, true);
    assert.equal(snap.hasSkipLink, true);
    assert.equal(snap.hasActiveNavOrLiveRegion, true);
    assert.deepEqual(
      snap.undersizedTargets.map((t) => t.selector),
      ['button#tiny-btn[2]', 'a#nav-home[3]'],
    );
  });

  it('eval expression allows < 50ch prose on narrow viewports (< 640px) while enforcing <= 75ch and full 50-75ch on >= 640px', () => {
    const longText = 'A'.repeat(100);
    const mkP = (id: string, widthPx: number) => ({
      tagName: 'P',
      id,
      hidden: false,
      textContent: longText,
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        right: widthPx,
        bottom: 40,
        width: widthPx,
        height: 40,
      }),
    });
    const narrowP = mkP('narrow', 336); // 336 / (16 * 0.5) = 42ch (< 50ch)
    const wideP = mkP('wide', 656);     // 656 / (16 * 0.5) = 82ch (> 75ch)

    const runAtWidth = (innerWidth: number) => {
      const expr = buildUxFloorEvalExpression({
        minTargetPx: innerWidth < 640 ? 44 : 24,
        minProseCh: 50,
        maxProseCh: 75,
      });
      const run = new Function('window', 'document', `return ${expr}`) as (w: unknown, d: unknown) => UxFloorDomSnapshot;
      return run(
        {
          innerWidth,
          getComputedStyle: () => ({ display: 'block', visibility: 'visible', fontSize: '16px' }),
        },
        {
          activeElement: null,
          body: { getBoundingClientRect: () => ({ width: innerWidth, height: 800 }) },
          documentElement: { scrollWidth: innerWidth, clientWidth: innerWidth },
          querySelectorAll: (sel: string) => (sel === 'p, article p' ? [narrowP, wideP] : []),
        },
      );
    };

    const mobileSnap = runAtWidth(390);
    assert.deepEqual(mobileSnap.proseOutOfBounds, [{ selector: 'p#wide[1]', approxCh: 82 }]);

    const desktopSnap = runAtWidth(1280);
    assert.deepEqual(desktopSnap.proseOutOfBounds, [
      { selector: 'p#narrow[0]', approxCh: 42 },
      { selector: 'p#wide[1]', approxCh: 82 },
    ]);
  });
});
