import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bindContainerDisplayMatrix } from '#shared/display-matrix/index';
import { runLiveContainmentSweep } from '../layoutDogfoodSweep.ts';

describe('examples/shared layoutDogfood layoutDogfoodSweep', () => {
  it('sweeps 5 scale breakpoints and restores prior strictBinding state', () => {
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
    const fakeRoot = { querySelectorAll: () => [] };

    const result = runLiveContainmentSweep(fakeRoot, controller);
    assert.equal(result.samplesTested, 5);
    assert.equal(result.violationCount, 0);
    assert.equal(result.passed, true);
    assert.equal(controller.getLayout().strictBinding, true);
    controller.disconnect();
  });
});
