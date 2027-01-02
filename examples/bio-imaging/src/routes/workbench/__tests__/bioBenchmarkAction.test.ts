import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createActionRunState } from '#shared';
import { runDna2BitBenchmark } from '#bio/features/codec/dnaBenchmark';
import type { Dna2BitBenchmarkResult } from '#bio/shared/types';
import {
  createBioBenchmarkController,
  type BioBenchmarkElementLike,
  type BioBenchmarkRootLike,
} from '../bioBenchmarkAction.ts';

interface FakeNode extends BioBenchmarkElementLike {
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

function makeHarness(compute: () => Dna2BitBenchmarkResult) {
  const race = makeButton('Run 100,000-Base Speed & Memory Race');
  const hero = makeButton('Run 100K-Base Speed Race');
  const status = makeNode('Ready');
  const metrics = makeNode('metrics');
  const section = makeNode('benchmark');
  const entries = new Map<string, FakeNode>([
    ['#btn-run-dna-race', race.node],
    ['#btn-hero-race', hero.node],
    ['#dna-benchmark-status', status],
    ['#dna-benchmark-metrics', metrics],
    ['#dna-benchmark', section],
  ]);
  const root: BioBenchmarkRootLike = { querySelector: (selector) => entries.get(selector) ?? null };
  const scheduler = makeScheduler();
  let elapsed = 0;
  const stamps: Array<{ readonly ok: boolean }> = [];
  const benchmarks: Dna2BitBenchmarkResult[] = [];
  const controller = createBioBenchmarkController({
    rootEl: root,
    state: createActionRunState(),
    compute,
    onBenchmark: (benchmark) => benchmarks.push(benchmark),
    onStamp: (stamp) => stamps.push(stamp),
    scheduleAfterPaint: scheduler.schedule,
    now: () => {
      const value = elapsed;
      elapsed += 8;
      return value;
    },
    clock: () => new Date(2026, 11, 27, 11, 5, 7),
  });
  return {
    controller,
    scheduler,
    race,
    hero,
    status,
    metrics,
    section,
    stamps,
    benchmarks,
  };
}

const BENCH = runDna2BitBenchmark(4000, 'GATTACA', 2);

describe('bio-imaging DNA benchmark action feedback', () => {
  it('paints busy before deferred compute, updates metrics in place, and changes labels to Re-Run', async () => {
    let computeCalls = 0;
    const h = makeHarness(() => {
      computeCalls += 1;
      return BENCH;
    });

    const pending = h.controller.run('btn-hero-race', true);
    assert.equal(computeCalls, 0);
    assert.equal(h.race.label.textContent, 'Running 100,000-base race…');
    assert.equal(h.hero.label.textContent, 'Running 100K-base race…');
    assert.equal(h.race.node.attrs.get('aria-busy'), 'true');
    assert.equal(h.hero.node.attrs.get('aria-busy'), 'true');
    assert.equal(h.hero.node.attrs.get('aria-disabled'), 'true');
    assert.equal(h.status.attrs.get('data-action-state'), 'busy');

    h.scheduler.release();
    const result = await pending;
    assert.equal(result.kind, 'success');
    assert.equal(computeCalls, 1);
    assert.ok(h.metrics.innerHTML.includes('EXACT 100%'));
    assert.ok(h.metrics.innerHTML.includes('GATTACA'));
    assert.deepEqual(h.benchmarks, [BENCH]);
    assert.equal(h.race.label.textContent, 'Re-Run 100,000-Base Speed & Memory Race');
    assert.equal(h.hero.label.textContent, 'Re-Run 100K-Base Speed Race');
    assert.equal(h.race.node.attrs.get('aria-busy'), 'false');
    assert.equal(h.hero.node.attrs.has('aria-disabled'), false);
    assert.equal(h.status.textContent, 'Updated 11:05:07 · run #1 · 8ms');
    assert.equal(h.status.attrs.get('data-action-state'), 'settled');
    assert.deepEqual(h.hero.node.focusCalls, [{ preventScroll: true }]);
    assert.deepEqual(h.section.scrollCalls, [{ behavior: 'smooth', block: 'start' }]);
    assert.equal(h.stamps[0]?.ok, true);
  });

  it('stamps repeat runs even when benchmark output is unchanged and keeps focus on the clicked control', async () => {
    const h = makeHarness(() => BENCH);
    const first = h.controller.run('btn-run-dna-race', false);
    h.scheduler.release();
    await first;
    const firstMetrics = h.metrics.innerHTML;
    assert.equal(h.status.textContent, 'Updated 11:05:07 · run #1 · 8ms');
    assert.equal(h.section.scrollCalls.length, 0);

    const second = h.controller.run('btn-run-dna-race', false);
    h.scheduler.release();
    const secondResult = await second;
    assert.equal(secondResult.kind, 'success');
    assert.equal(h.metrics.innerHTML, firstMetrics);
    assert.equal(h.status.textContent, 'Updated 11:05:07 · run #2 · 8ms');
    assert.equal(h.race.label.textContent, 'Re-Run 100,000-Base Speed & Memory Race');
    assert.equal(h.race.node.focusCalls.length, 2);
    assert.equal(h.section.scrollCalls.length, 0);
    assert.equal(h.metrics.innerHTML, firstMetrics);
  });

  it('reports an error stamp, restores the enabled initial label, and retains focus when compute fails', async () => {
    let first = true;
    const h = makeHarness(() => {
      if (first) {
        first = false;
        throw new Error('benchmark aborted');
      }
      return BENCH;
    });

    const pending = h.controller.run('btn-run-dna-race', false);
    h.scheduler.release();
    const result = await pending;
    assert.equal(result.kind, 'error');
    assert.equal(h.status.textContent, 'Failed 11:05:07 · run #1 · 8ms — benchmark aborted');
    assert.equal(h.status.attrs.get('data-action-state'), 'error');
    assert.equal(h.race.label.textContent, 'Run 100,000-Base Speed & Memory Race');
    assert.equal(h.race.node.attrs.get('aria-busy'), 'false');
    assert.equal(h.race.node.attrs.has('aria-disabled'), false);
    assert.equal(h.race.node.focusCalls.length, 1);
    assert.equal(h.stamps[0]?.ok, false);
    assert.equal(h.metrics.innerHTML, '');
  });
});
