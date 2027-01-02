import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  actionStatusView,
  createActionRunState,
  formatActionStamp,
  formatClockTime,
  renderActionStatus,
  setActionStatus,
} from '../actionStatus.ts';
import type { ActionStatusLike } from '../types.ts';

function makeStatus(): { readonly node: ActionStatusLike; readonly attrs: Map<string, string> } {
  const attrs = new Map<string, string>();
  return {
    node: {
      textContent: 'Ready',
      setAttribute(name: string, value: string) {
        attrs.set(name, value);
      },
    },
    attrs,
  };
}

describe('shared action-feedback status stamp and live region', () => {
  it('formats settled and failed stamps with HH:MM:SS, run count, elapsed ms, and detail', () => {
    const at = new Date(2026, 11, 27, 9, 4, 5);
    assert.equal(formatClockTime(at), '09:04:05');
    assert.equal(
      formatActionStamp({
        at,
        runCount: 2,
        elapsedMs: 12.6,
        ok: true,
      }),
      'Updated 09:04:05 · run #2 · 13ms',
    );
    assert.equal(
      formatActionStamp({
        at,
        runCount: 1,
        elapsedMs: -2,
        ok: false,
        detail: 'network down',
      }),
      'Failed 09:04:05 · run #1 · 0ms — network down',
    );
    assert.deepEqual(createActionRunState(), { runCount: 0, busy: false });
    assert.deepEqual(actionStatusView(null), {});
    assert.deepEqual(actionStatusView({
      at,
      runCount: 1,
      elapsedMs: 4,
      ok: true,
    }), {
      text: 'Updated 09:04:05 · run #1 · 4ms',
      state: 'settled',
    });
    assert.equal(actionStatusView({
      at,
      runCount: 1,
      elapsedMs: 4,
      ok: false,
      detail: 'x',
    }).state, 'error');
  });

  it('renders a polite status region with escaped content and updates state in place', () => {
    const markup = renderActionStatus('probe-status', {
      text: 'Updated <09:04:05> & "ok"',
      state: 'settled',
    });
    assert.ok(markup.includes('role="status"'));
    assert.ok(markup.includes('aria-live="polite"'));
    assert.ok(markup.includes('data-action-state="settled"'));
    assert.ok(markup.includes('Updated &lt;09:04:05&gt; &amp; &quot;ok&quot;'));
    assert.ok(renderActionStatus('idle-status').includes('>Ready</div>'));

    const { node, attrs } = makeStatus();
    setActionStatus(node, 'Running…', 'busy');
    assert.equal(node.textContent, 'Running…');
    assert.equal(attrs.get('data-action-state'), 'busy');
    setActionStatus(null, 'ignored', 'error');
  });
});
