import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ActionButtonLike } from '#shared';
import type { LiveNetworkProof } from '#portal/shared/api/liveNetworkProof';
import { createPortalProbeController, type ProbeRootLike } from '../portalProbeAction.ts';

interface FakeNode extends ActionButtonLike {
  readonly attrs: Map<string, string>;
  readonly focusCalls: Array<FocusOptions | undefined>;
  readonly scrollCalls: Array<ScrollIntoViewOptions | undefined>;
  scrollIntoView(options?: ScrollIntoViewOptions): void;
}

function makeNode(text: string): FakeNode {
  const attrs = new Map<string, string>();
  const focusCalls: Array<FocusOptions | undefined> = [];
  const scrollCalls: Array<ScrollIntoViewOptions | undefined> = [];
  return {
    textContent: text,
    attrs,
    focusCalls,
    scrollCalls,
    setAttribute(name: string, value: string) {
      attrs.set(name, value);
    },
    removeAttribute(name: string) {
      attrs.delete(name);
    },
    focus(options?: FocusOptions) {
      focusCalls.push(options);
    },
    scrollIntoView(options?: ScrollIntoViewOptions) {
      scrollCalls.push(options);
    },
  };
}

function makeButton(text: string) {
  const label = { textContent: text };
  const node = makeNode(text);
  node.querySelector = (selector: string) => (selector === '[data-action-label]' ? label : null);
  return { node, label };
}

function makeRoot(entries: Record<string, FakeNode>): ProbeRootLike {
  return {
    querySelector(selector: string) {
      return entries[selector] ?? null;
    },
  };
}

function makeScheduler() {
  const queue: Array<() => void> = [];
  return {
    schedule(task: () => void) {
      queue.push(task);
    },
    release() {
      queue.shift()?.();
    },
  };
}

function makeClock() {
  let elapsed = 0;
  return {
    now: () => {
      const value = elapsed;
      elapsed += 12;
      return value;
    },
    clock: () => new Date(2026, 11, 27, 14, 3, 9),
  };
}

const PROOF: LiveNetworkProof = {
  status: 'verified',
  brokenUrl: '/assets/clinical-portal.js',
  brokenHttpStatus: '404 Not Found',
  liveUrl: '/clinical-portal/assets/clinical-portal.js',
  liveHttpStatus: '200 OK',
  liveBytes: 2048,
  liveSha256: 'abcdef0123456789',
};

describe('clinical portal live probe action feedback', () => {
  it('paints busy state before the deferred probe and updates card/status in place on success', async () => {
    const button = makeButton('Re-Run Live fetch() + SHA-256 Check');
    const status = makeNode('Ready');
    const broken = makeNode('fetch("/assets/clinical-portal.js") → probing...');
    const live = makeNode('fetch(resolvedBundle) → probing...');
    const root = makeRoot({
      '#btn-run-probe': button.node,
      '#probe-status': status,
      '#probe-broken-status': broken,
      '#probe-live-status': live,
    });
    const scheduler = makeScheduler();
    const { now, clock } = makeClock();
    let probeCalls = 0;
    const received: LiveNetworkProof[] = [];
    const controller = createPortalProbeController({
      rootEl: root,
      runProbe: async () => {
        probeCalls += 1;
        return PROOF;
      },
      onProof: (proof) => received.push(proof),
      scheduleAfterPaint: scheduler.schedule,
      now,
      clock,
    });

    const pending = controller.refresh();
    assert.equal(probeCalls, 0);
    assert.equal(button.label.textContent, 'Probing live fetch() + SHA-256…');
    assert.equal(button.node.attrs.get('aria-busy'), 'true');
    assert.equal(button.node.attrs.get('aria-disabled'), 'true');
    assert.equal(status.textContent, 'Probing live fetch() and computing SHA-256…');
    assert.equal(status.attrs.get('data-action-state'), 'busy');

    scheduler.release();
    const result = await pending;
    assert.equal(result.kind, 'success');
    assert.equal(probeCalls, 1);
    assert.deepEqual(received, [PROOF]);
    assert.equal(button.node.textContent, 'Re-Run Live fetch() + SHA-256 Check');
    assert.equal(button.label.textContent, 'Re-Run Live fetch() + SHA-256 Check');
    assert.equal(button.node.attrs.get('aria-busy'), 'false');
    assert.equal(button.node.attrs.has('aria-disabled'), false);
    assert.equal(broken.textContent, 'fetch("/assets/clinical-portal.js") → 404 Not Found');
    assert.equal(live.textContent, 'fetch(resolvedBundle) → 200 OK · 2.0 KB · SHA-256: abcdef0123456789');
    assert.equal(status.textContent, 'Updated 14:03:09 · run #1 · 12ms');
    assert.equal(status.attrs.get('data-action-state'), 'settled');
    assert.deepEqual(controller.getStatus(), { text: 'Updated 14:03:09 · run #1 · 12ms', state: 'settled' });
    assert.deepEqual(button.node.focusCalls, [{ preventScroll: true }]);
  });

  it('shows an error state, restores the enabled control, and retains focus when the probe rejects', async () => {
    const button = makeButton('Re-Run Live fetch() + SHA-256 Check');
    const status = makeNode('Ready');
    const live = makeNode('fetch(resolvedBundle) → probing...');
    const root = makeRoot({
      '#btn-run-probe': button.node,
      '#probe-status': status,
      '#probe-live-status': live,
    });
    const scheduler = makeScheduler();
    const { now, clock } = makeClock();
    const controller = createPortalProbeController({
      rootEl: root,
      runProbe: async () => {
        throw new Error('network down');
      },
      scheduleAfterPaint: scheduler.schedule,
      now,
      clock,
    });

    const pending = controller.refresh();
    scheduler.release();
    const result = await pending;
    assert.equal(result.kind, 'error');
    assert.equal(live.textContent, 'fetch(resolvedBundle) → probe failed: network down');
    assert.equal(status.textContent, 'Failed 14:03:09 · run #1 · 12ms — network down');
    assert.equal(status.attrs.get('data-action-state'), 'error');
    assert.equal(button.label.textContent, 'Re-Run Live fetch() + SHA-256 Check');
    assert.equal(button.node.attrs.get('aria-busy'), 'false');
    assert.equal(button.node.attrs.has('aria-disabled'), false);
    assert.equal(button.node.focusCalls.length, 1);
    assert.deepEqual(controller.getStatus().state, 'error');
  });

  it('increments run stamps on repeat runs with identical output and stable focus', async () => {
    const button = makeButton('Re-Run Live fetch() + SHA-256 Check');
    const status = makeNode('Ready');
    const live = makeNode('fetch(resolvedBundle) → probing...');
    const root = makeRoot({
      '#btn-run-probe': button.node,
      '#probe-status': status,
      '#probe-live-status': live,
    });
    const scheduler = makeScheduler();
    const { now, clock } = makeClock();
    const controller = createPortalProbeController({
      rootEl: root,
      runProbe: async () => PROOF,
      scheduleAfterPaint: scheduler.schedule,
      now,
      clock,
    });

    const first = controller.refresh();
    scheduler.release();
    await first;
    assert.equal(status.textContent, 'Updated 14:03:09 · run #1 · 12ms');
    const firstLive = live.textContent;

    const second = controller.refresh();
    scheduler.release();
    await second;
    assert.equal(status.textContent, 'Updated 14:03:09 · run #2 · 12ms');
    assert.equal(live.textContent, firstLive);
    assert.equal(controller.runState.runCount, 2);
    assert.equal(button.node.focusCalls.length, 2);
  });

  it('can run a mount-switch refresh without stealing focus from the mount tab', async () => {
    const button = makeButton('Re-Run Live fetch() + SHA-256 Check');
    const root = makeRoot({ '#btn-run-probe': button.node, '#probe-status': makeNode('Ready') });
    const scheduler = makeScheduler();
    const controller = createPortalProbeController({
      rootEl: root,
      runProbe: async () => PROOF,
      scheduleAfterPaint: scheduler.schedule,
      now: () => 0,
      clock: () => new Date(2026, 11, 27, 14, 3, 9),
    });

    const pending = controller.refresh(null);
    scheduler.release();
    await pending;
    assert.equal(button.node.focusCalls.length, 0);
  });
});
