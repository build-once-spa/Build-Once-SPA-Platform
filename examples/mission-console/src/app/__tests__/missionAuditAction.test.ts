import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runAllEnclaveBoundaryAudit } from '#mission/features/enclave-audit/enclaveAudit';
import { createInitialMissionState } from '../missionAppHelpers.ts';
import {
  runMissionEnclaveAudit,
  type MissionAuditElementLike,
  type MissionAuditRootLike,
} from '../missionAuditAction.ts';

interface FakeNode extends MissionAuditElementLike {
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

describe('mission console 4-enclave audit action feedback', () => {
  it('paints busy, defers compute, preserves scroll, and restores focus with repeat settled stamps', async () => {
    const entries = new Map<string, FakeNode>();
    const cold = makeButton('Run 4-Enclave Audit Now');
    const audit = makeButton('Verify All 4 Enclave Boundaries (Zero-Rebuild Audit)');
    const results = makeNode('results');
    entries.set('#btn-cold-start-audit', cold.node);
    entries.set('#btn-audit-all-enclaves', audit.node);
    entries.set('#enclave-audit-status', makeNode('Ready'));
    entries.set('#enclave-audit-results', results);
    const root: MissionAuditRootLike = { querySelector: (selector) => entries.get(selector) ?? null };
    const state = createInitialMissionState();
    const scheduler = makeScheduler();
    const rendered: Array<{ cold: ReturnType<typeof makeButton>; results: FakeNode }> = [];
    let renderCount = 0;
    let computeCalls = 0;
    let elapsed = 0;
    const compute = (previewUnlocked: boolean) => {
      computeCalls += 1;
      return runAllEnclaveBoundaryAudit(previewUnlocked);
    };
    const render = (): void => {
      renderCount += 1;
      const nextCold = makeButton(
        state.boundaryVerdicts.length > 0 ? `Re-Run 4-Enclave Audit (${state.boundaryVerdicts.length} Logged)` : 'Run 4-Enclave Audit Now',
      );
      const nextResults = makeNode('results');
      entries.set('#btn-cold-start-audit', nextCold.node);
      entries.set('#btn-audit-all-enclaves', makeButton('Verify All 4 Enclave Boundaries (Zero-Rebuild Audit)').node);
      entries.set('#enclave-audit-status', makeNode('Ready'));
      entries.set('#enclave-audit-results', nextResults);
      rendered.push({ cold: nextCold, results: nextResults });
    };
    const options = {
      rootEl: root,
      state,
      render,
      triggerId: 'btn-cold-start-audit',
      scrollSelector: '#enclave-audit-results',
      compute,
      scheduleAfterPaint: scheduler.schedule,
      now: () => {
        const value = elapsed;
        elapsed += 23;
        return value;
      },
      clock: () => new Date(2026, 11, 27, 13, 7, 9),
    };

    const first = runMissionEnclaveAudit(options);
    assert.equal(computeCalls, 0);
    assert.equal(cold.label.textContent, 'Running 4-enclave audit…');
    assert.equal(cold.node.attrs.get('aria-busy'), 'true');
    assert.equal(cold.node.attrs.get('aria-disabled'), 'true');
    assert.equal(audit.node.attrs.get('aria-busy'), 'true');
    assert.equal(entries.get('#enclave-audit-status')?.attrs.get('data-action-state'), 'busy');

    scheduler.release();
    const firstResult = await first;
    assert.equal(firstResult.kind, 'success');
    assert.equal(computeCalls, 1);
    assert.equal(state.boundaryVerdicts.length, 4);
    assert.equal(state.auditRunStamp?.runCount, 1);
    assert.equal(renderCount, 1);
    assert.deepEqual(rendered[0]?.results.scrollCalls, [{ behavior: 'smooth', block: 'start' }]);
    assert.deepEqual(rendered[0]?.cold.node.focusCalls, [{ preventScroll: true }]);
    assert.equal(entries.get('#enclave-audit-status')?.textContent, 'Updated 13:07:09 · run #1 · 23ms');
    assert.equal(entries.get('#enclave-audit-status')?.attrs.get('data-action-state'), 'settled');

    const verdictNames = state.boundaryVerdicts.map((verdict) => verdict.probeName);
    const second = runMissionEnclaveAudit(options);
    scheduler.release();
    const secondResult = await second;
    assert.equal(secondResult.kind, 'success');
    assert.deepEqual(state.boundaryVerdicts.map((verdict) => verdict.probeName), verdictNames);
    assert.equal(state.boundaryVerdicts.length, 4);
    assert.equal(state.auditRunStamp?.runCount, 2);
    assert.equal(renderCount, 2);
    assert.equal(entries.get('#enclave-audit-status')?.textContent, 'Updated 13:07:09 · run #2 · 23ms');
    assert.deepEqual(rendered[1]?.cold.node.focusCalls, [{ preventScroll: true }]);
    assert.deepEqual(rendered[1]?.results.scrollCalls, [{ behavior: 'smooth', block: 'start' }]);
  });

  it('shows a failed settled status and restores enabled focus when audit compute throws', async () => {
    const cold = makeButton('Run 4-Enclave Audit Now');
    const audit = makeButton('Verify All 4 Enclave Boundaries (Zero-Rebuild Audit)');
    const status = makeNode('Ready');
    const entries = new Map<string, FakeNode>([
      ['#btn-cold-start-audit', cold.node],
      ['#btn-audit-all-enclaves', audit.node],
      ['#enclave-audit-status', status],
    ]);
    const root: MissionAuditRootLike = { querySelector: (selector) => entries.get(selector) ?? null };
    const state = createInitialMissionState();
    const scheduler = makeScheduler();
    const pending = runMissionEnclaveAudit({
      rootEl: root,
      state,
      render: () => {
        throw new Error('render should not run on failure');
      },
      triggerId: 'btn-audit-all-enclaves',
      scrollSelector: '#enclave-audit-results',
      compute: () => {
        throw new Error('audit failed');
      },
      scheduleAfterPaint: scheduler.schedule,
      now: () => 0,
      clock: () => new Date(2026, 11, 27, 13, 7, 9),
    });

    scheduler.release();
    const result = await pending;
    assert.equal(result.kind, 'error');
    assert.equal(status.textContent, 'Failed 13:07:09 · run #1 · 0ms — audit failed');
    assert.equal(status.attrs.get('data-action-state'), 'error');
    assert.equal(audit.label.textContent, 'Verify All 4 Enclave Boundaries (Zero-Rebuild Audit)');
    assert.equal(audit.node.attrs.get('aria-busy'), 'false');
    assert.equal(audit.node.attrs.has('aria-disabled'), false);
    assert.equal(audit.node.focusCalls.length, 1);
    assert.equal(state.auditRunStamp?.ok, false);
  });
});
