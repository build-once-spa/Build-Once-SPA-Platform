import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bindContainerDisplayMatrix } from '#shared/display-matrix/index';
import { bindLayoutDogfoodDrawer } from '../bindDrawer.ts';
import { createInitialDogfoodState } from '../presets.ts';

describe('examples/shared layoutDogfood bindDrawer', () => {
  it('binds drawer click/keydown listeners and cleans them up on dispose', () => {
    const hasPrevWindow = Reflect.has(globalThis, 'window');
    const prevWindow: unknown = Reflect.get(globalThis, 'window');
    let added = 0;
    let removed = 0;
    Reflect.set(globalThis, 'window', {
      innerWidth: 1280,
      innerHeight: 800,
      addEventListener: () => { added += 1; },
      removeEventListener: () => { removed += 1; },
    });

    try {
      const controller = bindContainerDisplayMatrix(
        {
          clientWidth: 1280,
          clientHeight: 800,
          getBoundingClientRect: () => ({ width: 1280, height: 800 }),
          setAttribute: () => undefined,
          style: { setProperty: () => undefined },
        },
        { clientClass: 'desktop', inputMode: 'pointer' },
      );
      const fakeRoot = {
        querySelector: () => null,
        querySelectorAll: () => [],
      };
      const cleanup = bindLayoutDogfoodDrawer(fakeRoot, controller, createInitialDogfoodState(), () => undefined);
      assert.ok(added >= 1);
      cleanup();
      assert.ok(removed >= 1);
      controller.disconnect();
    } finally {
      if (!hasPrevWindow) Reflect.deleteProperty(globalThis, 'window');
      else Reflect.set(globalThis, 'window', prevWindow);
    }
  });
});
