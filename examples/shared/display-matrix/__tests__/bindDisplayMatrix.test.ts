import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bindContainerDisplayMatrix } from '../bindDisplayMatrix.ts';

describe('examples/shared displayMatrix bindDisplayMatrix', () => {
  it('stamps attributes and updates layout across strictBinding, overrides, and simulated viewports', () => {
    const attrs = new Map<string, string>();
    const el = {
      clientWidth: 1280,
      clientHeight: 800,
      getBoundingClientRect: () => ({ width: 1280, height: 800 }),
      setAttribute: (k: string, v: string) => { attrs.set(k, v); },
      style: { setProperty: () => undefined },
    };

    const controller = bindContainerDisplayMatrix(el, { clientClass: 'desktop', inputMode: 'pointer' });
    assert.equal(controller.getLayout().mode, 'desktop-standard');
    assert.equal(attrs.get('data-layout-mode'), 'desktop-standard');

    controller.setStrictBinding(false);
    controller.setSimulatedViewport({ width: 390, height: 844 });
    assert.equal(controller.getLayout().mode, 'mobile-compact');

    controller.setStrictBinding(true);
    assert.equal(controller.getLayout().mode, 'desktop-standard');
    controller.disconnect();
  });
});
