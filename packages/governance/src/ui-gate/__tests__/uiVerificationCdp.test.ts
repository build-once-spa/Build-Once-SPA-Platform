import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  assertLightDarkShadowContrast,
  buildCdpPointerDragSequence,
  buildMediaEmulationParams,
  computeWcagContrastRatio,
} from '../uiVerificationCdp.ts';

describe('ui-gate/uiVerificationCdp', () => {
  it('builds deterministic CDP Input.dispatchMouseEvent drag sequences', () => {
    const seq = buildCdpPointerDragSequence(10, 20, 110, 70, 4);
    assert.equal(seq.length, 6);
    assert.equal(Object.isFrozen(seq), true);
    assert.deepEqual(seq[0], {
      method: 'Input.dispatchMouseEvent',
      params: {
        type: 'mousePressed',
        x: 10,
        y: 20,
        button: 'left',
        buttons: 1,
        clickCount: 1,
      },
    });
    assert.deepEqual(seq[2], {
      method: 'Input.dispatchMouseEvent',
      params: {
        type: 'mouseMoved',
        x: 60,
        y: 45,
        button: 'none',
        buttons: 1,
        clickCount: 0,
      },
    });
    assert.deepEqual(seq[5], {
      method: 'Input.dispatchMouseEvent',
      params: {
        type: 'mouseReleased',
        x: 110,
        y: 70,
        button: 'left',
        buttons: 0,
        clickCount: 1,
      },
    });

    assert.throws(() => buildCdpPointerDragSequence(0, 0, 10, 10, 0), /INVALID_SPEC/);
    assert.throws(() => buildCdpPointerDragSequence(Number.NaN, 0, 10, 10, 2), /INVALID_SPEC/);
  });

  it('generates CDP Emulation.setEmulatedMedia parameters for Tier 2 boundaries', () => {
    const media = buildMediaEmulationParams({
      minWidthPx: 320,
      zeroValue: 0,
      minMax: [0, 100],
      prefersReducedMotion: 'reduce',
      forcedColors: 'active',
      prefersColorScheme: 'dark',
    });
    assert.equal(Object.isFrozen(media), true);
    assert.deepEqual(media.features, [
      { name: 'prefers-reduced-motion', value: 'reduce' },
      { name: 'forced-colors', value: 'active' },
      { name: 'prefers-color-scheme', value: 'dark' },
    ]);

    const noScheme = buildMediaEmulationParams({
      minWidthPx: 320,
      zeroValue: 0,
      minMax: [0, 1],
      prefersReducedMotion: 'no-preference',
      forcedColors: 'none',
    });
    assert.equal(noScheme.features.length, 2);
  });

  it('computes WCAG 2.1 contrast across hex and rgb/rgba inputs and fails fast on malformed colors', () => {
    assert.equal(computeWcagContrastRatio('#ffffff', '#000000'), 21);
    assert.equal(computeWcagContrastRatio('#000', '#fff'), 21);
    assert.equal(computeWcagContrastRatio('#111827ff', 'rgb(255, 255, 255)'), 17.7397);
    assert.ok(computeWcagContrastRatio('rgba(15 23 42 / 0.9)', '#f8fafc') > 15);

    assert.throws(() => computeWcagContrastRatio('not-a-color', '#fff'), /INVALID_COLOR_INPUT/);
    assert.throws(() => computeWcagContrastRatio('#12345', '#fff'), /INVALID_COLOR_INPUT/);
    assert.throws(() => computeWcagContrastRatio('#00000000', '#fff'), /INVALID_COLOR_INPUT/);
    assert.throws(() => computeWcagContrastRatio('rgb(300, 0, 0)', '#fff'), /INVALID_COLOR_INPUT/);
    assert.throws(() => computeWcagContrastRatio('rgba(0, 0, 0, 0)', '#fff'), /INVALID_COLOR_INPUT/);
  });

  it('enforces Light/Dark Shadow DOM WCAG thresholds (>= 4.5 text, >= 3.0 large/UI)', () => {
    const passed = assertLightDarkShadowContrast([
      {
        id: 'light-text',
        mode: 'light',
        selector: 'ui-slider::part(label)',
        foreground: '#111827',
        background: '#ffffff',
      },
      {
        id: 'dark-border',
        mode: 'dark',
        selector: 'ui-slider::part(track)',
        foreground: '#94a3b8',
        background: '#0f172a',
        isLargeOrUi: true,
      },
    ]);
    assert.equal(passed.length, 2);
    assert.ok((passed[0]?.ratio ?? 0) >= 4.5);
    assert.ok((passed[1]?.ratio ?? 0) >= 3.0);

    assert.throws(() => assertLightDarkShadowContrast([]), /TIER4_CONTRAST_FAILED/);
    assert.throws(
      () =>
        assertLightDarkShadowContrast([
          {
            id: 'low-contrast',
            mode: 'light',
            selector: '.muted',
            foreground: '#9ca3af',
            background: '#ffffff',
          },
        ]),
      /TIER4_CONTRAST_FAILED/,
    );
  });
});
