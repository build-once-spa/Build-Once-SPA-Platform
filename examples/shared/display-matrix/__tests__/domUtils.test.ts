import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  escapeHtml,
  measureContainer,
  resolveInitialStrictFlag,
  stampElementAttributes,
} from '../domUtils.ts';
import { DISPLAY_LAYOUT_MATRIX } from '../matrixSpec.ts';

describe('examples/shared displayMatrix domUtils', () => {
  it('measures containers, stamps DOM layout attributes, and resolves initial strictBinding', () => {
    const attrs = new Map<string, string>();
    const styles = new Map<string, string | null>();
    const el = {
      clientWidth: 900,
      clientHeight: 600,
      getBoundingClientRect: () => ({ width: 800, height: 600 }),
      setAttribute: (k: string, v: string) => { attrs.set(k, v); },
      style: { setProperty: (k: string, v: string | null) => { styles.set(k, v); } },
    };

    assert.equal(measureContainer(el).width, 800);
    stampElementAttributes(el, {
      ...DISPLAY_LAYOUT_MATRIX['tablet-split'],
      strictBinding: true,
      isOverridden: false,
      overrideSource: 'none',
      effectiveWidthPx: 800,
      scale01: 0.3,
    });
    assert.equal(attrs.get('data-layout-mode'), 'tablet-split');
    assert.equal(styles.get('--layout-grid-cols'), '2');

    assert.equal(resolveInitialStrictFlag({}, {
      mode: 'mobile-compact',
      scale01: null,
      strictFlag: null,
      requestedAuto: false,
    }), false);
    assert.equal(resolveInitialStrictFlag({}, {
      mode: null,
      scale01: null,
      strictFlag: null,
      requestedAuto: true,
    }), true);
    assert.equal(escapeHtml(`<x "y" & 'z'>`), '&lt;x &quot;y&quot; &amp; &#39;z&#39;&gt;');
  });
});
