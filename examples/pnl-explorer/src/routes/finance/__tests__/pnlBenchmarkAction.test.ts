import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createActionRunState } from '#shared';
import { generatePnlDatasets, runLivePnlBenchmark } from '#pnl/features/engine/index';
import type { BenchmarkComparison } from '#pnl/shared/types';
import {
  createPnlBenchmarkController,
  type PnlBenchmarkElementLike,
  type PnlBenchmarkRootLike,
} from '../pnlBenchmarkAction.ts';

interface FakeNode extends PnlBenchmarkElementLike {
  readonly attrs: Map<string, string>;
  readonly focusCalls: Array<FocusOptions | undefined>;
  readonly scrollCalls: Array<ScrollIntoViewOptions | undefined>;
  innerHTML: string;
  scrollIntoView(options?: ScrollIntoViewOptions): void;
}

function makeNode(text: string): FakeNode {
  const attrs = new Map<string, string>();
  const focusCalls: Array<FocusOptions | undefined> = [];
  const scrollCalls: Array<ScrollIntoViewOptions | undefined> = [];
  return {
    textContent: text,
    innerHTML: '',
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

const DATA = generatePnlDatasets(200);
const BENCH: BenchmarkComparison = runLivePnlBenchmark(DATA.rows, DATA.columnar, 1);

function makeHarness(compute: () => BenchmarkComparison) {
  const proof = makeButton('Run Live 50K Benchmark');
  const hero = makeButton('Run Live 50K Benchmark');
  const status = makeNode('Ready');
  const metrics = makeNode('metrics');
  const section = makeNode('benchmark');
  const entries = new Map<string, FakeNode>([
    ['#btn-run-benchmark', proof.node],
    ['#btn-hero-benchmark', hero.node],
    ['#pnl-benchmark-status', status],
    ['#pnl-benchmark-metrics', metrics],
    ['#columnar-benchmark', section],
  ]);
  const root: PnlBenchmarkRootLike = { querySelector: (selector) => entries.get(selector) ?? null };
  const scheduler = makeScheduler();
  let elapsed = 0;
  const stamps: Array<{ readonly ok: boolean }> = [];
  const controller = createPnlBenchmarkController({
    rootEl: root,
    state: createActionRunState(),
    compute,
    onBenchmark: () => { },
    onStamp: (stamp) => stamps.push(stamp),
    scheduleAfterPaint: scheduler.schedule,
    now: () => {
      const value = elapsed;
      elapsed += 97;
      return value;
    },
    clock: () => new Date(2026, 11, 27, 12, 6, 8),
  });
  return {
    controller,
    scheduler,
    proof,
    hero,
    status,
    metrics,
    section,
    stamps,
  };
}

describe('pnl-explorer 50K benchmark action feedback', () => {
  it('paints busy in a prior task before the blocking compute and settles metrics in place', async () => {
    let computeCalls = 0;
    const h = makeHarness(() => {
      computeCalls += 1;
      return BENCH;
    });

    const pending = h.controller.run('btn-hero-benchmark', true);
    assert.equal(computeCalls, 0);
    assert.equal(h.proof.label.textContent, 'Running 50K benchmark…');
    assert.equal(h.hero.label.textContent, 'Running 50K benchmark…');
    assert.equal(h.proof.node.attrs.get('aria-busy'), 'true');
    assert.equal(h.hero.node.attrs.get('aria-disabled'), 'true');
    assert.equal(h.status.attrs.get('data-action-state'), 'busy');

    h.scheduler.release();
    const result = await pending;
    assert.equal(result.kind, 'success');
    assert.equal(computeCalls, 1);
    assert.ok(h.metrics.innerHTML.includes('PASS (< 1e-6 USD)'));
    assert.ok(h.metrics.innerHTML.includes('Columnar TypedArray Scan'));
    assert.equal(h.proof.label.textContent, 'Re-Run Live 50K Benchmark');
    assert.equal(h.hero.label.textContent, 'Re-Run Live 50K Benchmark');
    assert.equal(h.proof.node.attrs.get('aria-busy'), 'false');
    assert.equal(h.hero.node.attrs.has('aria-disabled'), false);
    assert.equal(h.status.textContent, 'Updated 12:06:08 · run #1 · 97ms');
    assert.equal(h.status.attrs.get('data-action-state'), 'settled');
    assert.deepEqual(h.hero.node.focusCalls, [{ preventScroll: true }]);
    assert.deepEqual(h.section.scrollCalls, [{ behavior: 'smooth', block: 'start' }]);
    assert.equal(h.stamps[0]?.ok, true);
  });

  it('increments stamps on unchanged repeat output and preserves focus on the clicked button', async () => {
    const h = makeHarness(() => BENCH);
    const first = h.controller.run('btn-run-benchmark', false);
    h.scheduler.release();
    await first;
    const firstMetrics = h.metrics.innerHTML;
    assert.equal(h.status.textContent, 'Updated 12:06:08 · run #1 · 97ms');
    assert.equal(h.hero.label.textContent, 'Re-Run Live 50K Benchmark');

    const second = h.controller.run('btn-run-benchmark', false);
    h.scheduler.release();
    await second;
    assert.equal(h.metrics.innerHTML, firstMetrics);
    assert.equal(h.status.textContent, 'Updated 12:06:08 · run #2 · 97ms');
    assert.equal(h.proof.label.textContent, 'Re-Run Live 50K Benchmark');
    assert.equal(h.proof.node.focusCalls.length, 2);
    assert.equal(h.section.scrollCalls.length, 0);
  });

  it('shows error state, re-enables the control, and keeps focus when benchmark compute throws', async () => {
    const h = makeHarness(() => {
      throw new Error('benchmark failed');
    });

    const pending = h.controller.run('btn-run-benchmark', false);
    h.scheduler.release();
    const result = await pending;
    assert.equal(result.kind, 'error');
    assert.equal(h.status.textContent, 'Failed 12:06:08 · run #1 · 97ms — benchmark failed');
    assert.equal(h.status.attrs.get('data-action-state'), 'error');
    assert.equal(h.proof.label.textContent, 'Run Live 50K Benchmark');
    assert.equal(h.proof.node.attrs.get('aria-busy'), 'false');
    assert.equal(h.proof.node.attrs.has('aria-disabled'), false);
    assert.equal(h.proof.node.focusCalls.length, 1);
    assert.equal(h.stamps[0]?.ok, false);
  });
});
