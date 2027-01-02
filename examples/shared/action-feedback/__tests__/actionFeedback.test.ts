import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runActionWithFeedback } from '../actionFeedback.ts';
import { createActionRunState } from '../actionStatus.ts';
import type { ActionButtonLike, ActionStatusLike } from '../types.ts';

function createButton(initialLabel: string) {
  const attrs = new Map<string, string>();
  const label = { textContent: initialLabel };
  const focusCalls: Array<FocusOptions | undefined> = [];
  const button: ActionButtonLike = {
    textContent: initialLabel,
    setAttribute(name: string, value: string) {
      attrs.set(name, value);
    },
    removeAttribute(name: string) {
      attrs.delete(name);
    },
    querySelector(selector: string) {
      return selector === '[data-action-label]' ? label : null;
    },
    focus(options?: FocusOptions) {
      focusCalls.push(options);
    },
  };
  return {
    button,
    label,
    attrs,
    focusCalls,
  };
}

function createStatus() {
  const attrs = new Map<string, string>();
  const status: ActionStatusLike = {
    textContent: 'Ready',
    setAttribute(name: string, value: string) {
      attrs.set(name, value);
    },
  };
  return { status, attrs };
}

function createScheduler() {
  const queue: Array<() => void> = [];
  return {
    schedule(task: () => void) {
      queue.push(task);
    },
    release() {
      const next = queue.shift();
      next?.();
    },
    pending: () => queue.length,
  };
}

function createClock() {
  let elapsed = 0;
  return {
    now: () => {
      const value = elapsed;
      elapsed += 13;
      return value;
    },
    clock: () => new Date(2026, 11, 27, 9, 4, 5),
  };
}

describe('shared runActionWithFeedback busy/settled runner', () => {
  it('paints busy state before deferred work, then settles in place and restores focus', async () => {
    const { button, label, attrs, focusCalls } = createButton('Run Probe');
    const { status, attrs: statusAttrs } = createStatus();
    const state = createActionRunState();
    const scheduler = createScheduler();
    const { now, clock } = createClock();
    let workCalls = 0;

    const pending = runActionWithFeedback({
      state,
      buttons: [{ button, idleLabel: 'Re-Run Probe', busyLabel: 'Running Probe…' }],
      status,
      busyStatusText: 'Probing…',
      run: () => {
        workCalls += 1;
        return 'verified';
      },
      scheduleAfterPaint: scheduler.schedule,
      now,
      clock,
    });

    assert.equal(workCalls, 0);
    assert.equal(scheduler.pending(), 1);
    assert.equal(label.textContent, 'Running Probe…');
    assert.equal(attrs.get('aria-busy'), 'true');
    assert.equal(attrs.get('aria-disabled'), 'true');
    assert.equal(status.textContent, 'Probing…');
    assert.equal(statusAttrs.get('data-action-state'), 'busy');

    scheduler.release();
    const result = await pending;
    assert.equal(result.kind, 'success');
    assert.equal(workCalls, 1);
    assert.equal(label.textContent, 'Re-Run Probe');
    assert.equal(attrs.get('aria-busy'), 'false');
    assert.equal(attrs.has('aria-disabled'), false);
    assert.equal(status.textContent, 'Updated 09:04:05 · run #1 · 13ms');
    assert.equal(statusAttrs.get('data-action-state'), 'settled');
    assert.deepEqual(focusCalls, [{ preventScroll: true }]);
    assert.equal(state.runCount, 1);
    assert.equal(state.busy, false);
  });

  it('shows an error stamp, re-enables the control, and restores focus when work fails', async () => {
    const { button, label, attrs, focusCalls } = createButton('Run Probe');
    const { status, attrs: statusAttrs } = createStatus();
    const state = createActionRunState();
    const scheduler = createScheduler();
    const { now, clock } = createClock();

    const pending = runActionWithFeedback({
      state,
      buttons: [{ button, idleLabel: 'Run Probe' }],
      status,
      run: () => {
        throw new Error('network down');
      },
      scheduleAfterPaint: scheduler.schedule,
      now,
      clock,
    });
    scheduler.release();
    const result = await pending;

    assert.equal(result.kind, 'error');
    assert.equal(label.textContent, 'Run Probe');
    assert.equal(attrs.get('aria-busy'), 'false');
    assert.equal(attrs.has('aria-disabled'), false);
    assert.equal(status.textContent, 'Failed 09:04:05 · run #1 · 13ms — network down');
    assert.equal(statusAttrs.get('data-action-state'), 'error');
    assert.equal(focusCalls.length, 1);
    assert.equal(state.busy, false);
  });

  it('keeps incrementing run stamps on repeat runs with identical output and stable focus', async () => {
    const { button, label, focusCalls } = createButton('Run Probe');
    const { status } = createStatus();
    const state = createActionRunState();
    const scheduler = createScheduler();
    const { now, clock } = createClock();
    const options = {
      state,
      buttons: [{ button, idleLabel: 'Re-Run Probe' }],
      status,
      run: () => 'same result',
      scheduleAfterPaint: scheduler.schedule,
      now,
      clock,
    };

    const first = runActionWithFeedback(options);
    scheduler.release();
    assert.equal((await first).kind, 'success');
    assert.equal(status.textContent, 'Updated 09:04:05 · run #1 · 13ms');
    assert.equal(label.textContent, 'Re-Run Probe');

    const second = runActionWithFeedback(options);
    assert.equal(label.textContent, 'Running…');
    scheduler.release();
    const secondResult = await second;
    assert.equal(secondResult.kind, 'success');
    assert.equal(secondResult.kind === 'success' ? secondResult.value : '', 'same result');
    assert.equal(status.textContent, 'Updated 09:04:05 · run #2 · 13ms');
    assert.equal(focusCalls.length, 2);
    assert.equal(state.runCount, 2);
  });

  it('guards double-fire while busy and supports skipping focus restoration', async () => {
    const { button, focusCalls } = createButton('Run Probe');
    const state = createActionRunState();
    const scheduler = createScheduler();
    const { now, clock } = createClock();
    let workCalls = 0;
    const options = {
      state,
      buttons: [{ button, idleLabel: 'Re-Run Probe' }],
      run: () => {
        workCalls += 1;
        return 'ok';
      },
      scheduleAfterPaint: scheduler.schedule,
      now,
      clock,
      focusTarget: null,
    };

    const first = runActionWithFeedback(options);
    const skipped = await runActionWithFeedback(options);
    assert.equal(skipped.kind, 'skipped');
    assert.equal(workCalls, 0);
    scheduler.release();
    assert.equal((await first).kind, 'success');
    assert.equal(workCalls, 1);
    assert.equal(state.runCount, 1);
    assert.equal(focusCalls.length, 0);
  });
});
