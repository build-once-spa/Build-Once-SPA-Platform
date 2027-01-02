import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createActionRunState } from '#shared';
import { CLINICAL_PM_SCORECARD_COPY, runFullBoundaryVerificationSuite } from '#portal/features/abac/index';
import { SYNTHETIC_INTAKE_CASES } from '#portal/shared/data/portalData';
import {
  runPortalBoundarySuite,
  type PortalSuiteRunState,
  type SuiteElementLike,
  type SuiteRootLike,
} from '../portalSuiteAction.ts';

interface FakeNode extends SuiteElementLike {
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

function makeState(): PortalSuiteRunState {
  return {
    cases: [...SYNTHETIC_INTAKE_CASES],
    suiteSummary: '',
    auditLog: [],
    suiteRunState: createActionRunState(),
    suiteRunStamp: null,
  };
}

describe('clinical portal 7-probe suite feedback', () => {
  it('paints busy state, defers compute, re-renders settled status, scrolls, and restores focus across repeats', async () => {
    const entries = new Map<string, FakeNode>();
    const cold = makeButton('Run 7-Probe Proof Now');
    const suite = makeButton('Run Full 7-Probe Boundary Suite');
    const results = makeNode('results');
    entries.set('#btn-cold-start-proof', cold.node);
    entries.set('#btn-run-boundary-suite', suite.node);
    entries.set('#abac-suite-status', makeNode('Ready'));
    entries.set('#abac-audit-panel', results);
    const root: SuiteRootLike = { querySelector: (selector) => entries.get(selector) ?? null };
    const scheduler = makeScheduler();
    const state = makeState();
    let renderCount = 0;
    let suiteCalls = 0;
    let elapsed = 0;
    const rendered: Array<{ cold: ReturnType<typeof makeButton>; results: FakeNode }> = [];

    const render = (): void => {
      renderCount += 1;
      const nextCold = makeButton(state.suiteRunStamp ? 'Re-Run 7-Probe Proof (7/7 Passed)' : 'Run 7-Probe Proof Now');
      const nextResults = makeNode('results');
      entries.set('#btn-cold-start-proof', nextCold.node);
      entries.set('#btn-run-boundary-suite', makeButton('Run Full 7-Probe Boundary Suite').node);
      entries.set('#abac-suite-status', makeNode('Ready'));
      entries.set('#abac-audit-panel', nextResults);
      rendered.push({ cold: nextCold, results: nextResults });
    };

    const options = {
      rootEl: root,
      state,
      render,
      triggerId: 'btn-cold-start-proof',
      scrollSelector: '#abac-audit-panel',
      runSuite: (cases: typeof SYNTHETIC_INTAKE_CASES) => {
        suiteCalls += 1;
        return runFullBoundaryVerificationSuite(cases);
      },
      scheduleAfterPaint: scheduler.schedule,
      now: () => {
        const value = elapsed;
        elapsed += 10;
        return value;
      },
      clock: () => new Date(2026, 11, 27, 10, 2, 3),
    };

    const first = runPortalBoundarySuite(options);
    assert.equal(suiteCalls, 0);
    assert.equal(cold.label.textContent, 'Running 7-probe proof…');
    assert.equal(cold.node.attrs.get('aria-busy'), 'true');
    assert.equal(cold.node.attrs.get('aria-disabled'), 'true');
    assert.equal(entries.get('#abac-suite-status')?.attrs.get('data-action-state'), 'busy');

    scheduler.release();
    const firstResult = await first;
    assert.equal(firstResult.kind, 'success');
    assert.equal(suiteCalls, 1);
    assert.equal(renderCount, 1);
    assert.equal(state.suiteSummary, CLINICAL_PM_SCORECARD_COPY.headline);
    assert.equal(state.suiteRunStamp?.runCount, 1);
    assert.equal(state.auditLog.length, 7);
    assert.deepEqual(rendered[0]?.results.scrollCalls, [{ behavior: 'smooth', block: 'start' }]);
    assert.deepEqual(rendered[0]?.cold.node.focusCalls, [{ preventScroll: true }]);
    assert.equal(entries.get('#abac-suite-status')?.textContent, 'Updated 10:02:03 · run #1 · 10ms');
    assert.equal(entries.get('#abac-suite-status')?.attrs.get('data-action-state'), 'settled');

    const previousSummary = state.suiteSummary;
    const second = runPortalBoundarySuite(options);
    assert.equal(entries.get('#btn-cold-start-proof')?.attrs.get('aria-busy'), 'true');
    scheduler.release();
    const secondResult = await second;
    assert.equal(secondResult.kind, 'success');
    assert.equal(state.suiteSummary, previousSummary);
    assert.equal(state.suiteRunStamp?.runCount, 2);
    assert.equal(renderCount, 2);
    assert.equal(entries.get('#abac-suite-status')?.textContent, 'Updated 10:02:03 · run #2 · 10ms');
    assert.deepEqual(rendered[1]?.cold.node.focusCalls, [{ preventScroll: true }]);
  });

  it('shows a failed stamp and restores the enabled control when suite compute throws', async () => {
    const cold = makeButton('Run 7-Probe Proof Now');
    const entries = new Map<string, FakeNode>([
      ['#btn-cold-start-proof', cold.node],
      ['#abac-suite-status', makeNode('Ready')],
    ]);
    const root: SuiteRootLike = { querySelector: (selector) => entries.get(selector) ?? null };
    const scheduler = makeScheduler();
    const state = makeState();
    const pending = runPortalBoundarySuite({
      rootEl: root,
      state,
      render: () => {
        throw new Error('render should not run on failure');
      },
      triggerId: 'btn-cold-start-proof',
      scrollSelector: '#abac-audit-panel',
      runSuite: () => {
        throw new Error('suite failed');
      },
      scheduleAfterPaint: scheduler.schedule,
      now: () => 0,
      clock: () => new Date(2026, 11, 27, 10, 2, 3),
    });

    scheduler.release();
    const result = await pending;
    assert.equal(result.kind, 'error');
    assert.equal(entries.get('#abac-suite-status')?.textContent, 'Failed 10:02:03 · run #1 · 0ms — suite failed');
    assert.equal(cold.node.attrs.get('aria-busy'), 'false');
    assert.equal(cold.node.attrs.has('aria-disabled'), false);
    assert.equal(cold.node.focusCalls.length, 1);
    assert.equal(state.suiteRunStamp?.ok, false);
  });
});
