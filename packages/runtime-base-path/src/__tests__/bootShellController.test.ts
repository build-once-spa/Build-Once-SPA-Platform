import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_BOOT_SHELL_DELAY_MS,
  createBootShellTimerController,
  type BootShellTimerAdapter,
} from '../index.ts';

describe('runtime-base-path createBootShellTimerController', () => {
  it('stays hidden across [0, delayMs) and reveals strictly at exact delayMs with default 180ms', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    t.after(() => t.mock.timers.reset());

    let revealCount = 0;
    const controller = createBootShellTimerController({
      onReveal: () => {
        revealCount += 1;
      },
    });

    assert.deepEqual(controller.getSnapshot(), {
      phase: 'idle',
      delayMs: DEFAULT_BOOT_SHELL_DELAY_MS,
      revealed: false,
      dismissed: false,
    });

    assert.deepEqual(controller.start(), {
      phase: 'pending',
      delayMs: DEFAULT_BOOT_SHELL_DELAY_MS,
      revealed: false,
      dismissed: false,
    });

    t.mock.timers.tick(DEFAULT_BOOT_SHELL_DELAY_MS - 1);
    assert.equal(revealCount, 0);
    assert.equal(controller.getSnapshot().phase, 'pending');
    assert.equal(controller.getSnapshot().revealed, false);

    t.mock.timers.tick(1);
    assert.equal(revealCount, 1);
    assert.deepEqual(controller.getSnapshot(), {
      phase: 'visible',
      delayMs: DEFAULT_BOOT_SHELL_DELAY_MS,
      revealed: true,
      dismissed: false,
    });

    t.mock.timers.tick(5000);
    assert.equal(revealCount, 1);
  });

  it('respects custom delayMs and never fires at delayMs - 1', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    t.after(() => t.mock.timers.reset());

    let revealCount = 0;
    const controller = createBootShellTimerController({
      delayMs: 350,
      onReveal: () => {
        revealCount += 1;
      },
    });

    controller.start();
    t.mock.timers.tick(349);
    assert.equal(revealCount, 0);
    assert.equal(controller.getSnapshot().phase, 'pending');

    t.mock.timers.tick(1);
    assert.equal(revealCount, 1);
    assert.equal(controller.getSnapshot().phase, 'visible');
  });

  it('cancels pending reveal when dismiss() runs before delayMs elapses', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    t.after(() => t.mock.timers.reset());

    let revealCount = 0;
    let dismissCount = 0;
    let lastWasRevealed: boolean | null = null;
    const controller = createBootShellTimerController({
      delayMs: 250,
      onReveal: () => {
        revealCount += 1;
      },
      onDismiss: ({ wasRevealed }) => {
        dismissCount += 1;
        lastWasRevealed = wasRevealed;
      },
    });

    controller.start();
    t.mock.timers.tick(249);
    assert.equal(revealCount, 0);

    const afterDismiss = controller.dismiss();
    assert.deepEqual(afterDismiss, {
      phase: 'dismissed',
      delayMs: 250,
      revealed: false,
      dismissed: true,
    });
    assert.equal(dismissCount, 1);
    assert.equal(lastWasRevealed, false);

    t.mock.timers.tick(1250);
    assert.equal(revealCount, 0);
    assert.equal(controller.getSnapshot().revealed, false);
  });

  it('marks wasRevealed true on post-reveal dismiss and keeps start/dismiss idempotent', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    t.after(() => t.mock.timers.reset());

    let revealCount = 0;
    let dismissCount = 0;
    let lastWasRevealed: boolean | null = null;
    const controller = createBootShellTimerController({
      delayMs: 200,
      onReveal: () => {
        revealCount += 1;
      },
      onDismiss: ({ wasRevealed }) => {
        dismissCount += 1;
        lastWasRevealed = wasRevealed;
      },
    });

    controller.start();
    controller.start();
    t.mock.timers.tick(200);
    assert.equal(revealCount, 1);

    controller.dismiss();
    controller.dismiss();
    assert.equal(dismissCount, 1);
    assert.equal(lastWasRevealed, true);
    assert.equal(controller.start().phase, 'dismissed');

    const idleDismissed = createBootShellTimerController({ delayMs: 180 });
    assert.equal(idleDismissed.dismiss().phase, 'dismissed');
    assert.equal(idleDismissed.start().phase, 'dismissed');
    t.mock.timers.tick(500);
    assert.equal(idleDismissed.getSnapshot().revealed, false);
  });

  it('clamps non-finite/out-of-bounds delayMs and supports custom timer adapters safely', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    t.after(() => t.mock.timers.reset());

    let zeroRevealed = false;
    const zeroDelay = createBootShellTimerController({
      delayMs: -50,
      onReveal: () => {
        zeroRevealed = true;
      },
    });
    assert.equal(zeroDelay.getSnapshot().delayMs, 0);
    zeroDelay.start();
    t.mock.timers.tick(0);
    assert.equal(zeroRevealed, true);

    assert.equal(createBootShellTimerController({ delayMs: Number.NaN }).getSnapshot().delayMs, 180);
    assert.equal(createBootShellTimerController({ delayMs: Number.POSITIVE_INFINITY }).getSnapshot().delayMs, 180);
    assert.equal(createBootShellTimerController({ delayMs: 99_999 }).getSnapshot().delayMs, 10_000);

    let scheduledCallback: (() => void) | null = null;
    const clearedHandles: unknown[] = [];
    let adapterRevealCount = 0;
    const customToken = { id: 'custom-handle' };
    const customTimers: BootShellTimerAdapter = {
      setTimeout(callback) {
        scheduledCallback = callback;
        return customToken;
      },
      clearTimeout(handle) {
        clearedHandles.push(handle);
      },
    };

    const custom = createBootShellTimerController({
      delayMs: 300,
      timers: customTimers,
      onReveal: () => {
        adapterRevealCount += 1;
      },
    });

    custom.start();
    custom.dismiss();
    assert.deepEqual(clearedHandles, [customToken]);
    if (scheduledCallback) {
      const staleTrigger: () => void = scheduledCallback;
      staleTrigger();
    }
    assert.equal(adapterRevealCount, 0);
  });
});
