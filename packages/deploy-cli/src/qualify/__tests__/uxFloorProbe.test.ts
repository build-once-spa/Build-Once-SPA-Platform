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
        violations: [{ selector: 'div#card[0]', kind: 'viewport-overflow', detail: 'Overflows right edge.' }],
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
});
