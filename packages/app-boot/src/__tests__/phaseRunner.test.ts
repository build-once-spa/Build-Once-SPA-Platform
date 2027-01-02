import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BOOT_PHASES, runBootPhase } from '../phaseRunner.ts';
import type { BootTraceEntry } from '../types.ts';

describe('app-boot phaseRunner', () => {
  it('defines the canonical 7-phase boot order', () => {
    assert.deepEqual(BOOT_PHASES, [
      'env',
      'prepare',
      'services',
      'mount',
      'preloadRoute',
      'start',
      'dispose',
    ]);
  });

  it('records skipped when phase callback is omitted', async () => {
    const trace: BootTraceEntry[] = [];
    const seen: BootTraceEntry[] = [];

    const value = await runBootPhase('prepare', undefined, 'fallback', {
      trace,
      now: () => 100,
      onPhase: (entry) => seen.push(entry),
    });

    assert.equal(value, 'fallback');
    assert.deepEqual(trace, [{ phase: 'prepare', status: 'skipped', durationMs: 0 }]);
    assert.deepEqual(seen, trace);
  });

  it('records ok with measured durationMs when phase succeeds', async () => {
    let tick = 10;
    const trace: BootTraceEntry[] = [];

    const value = await runBootPhase(
      'services',
      async () => {
        tick += 25;
        return { ready: true };
      },
      { ready: false },
      { trace, now: () => tick },
    );

    assert.deepEqual(value, { ready: true });
    assert.deepEqual(trace, [{ phase: 'services', status: 'ok', durationMs: 25 }]);
  });

  it('records error with detail and rethrows when phase fails', async () => {
    let tick = 50;
    const trace: BootTraceEntry[] = [];

    await assert.rejects(
      () =>
        runBootPhase(
          'mount',
          () => {
            tick += 12;
            throw new Error('root element missing');
          },
          undefined,
          { trace, now: () => tick },
        ),
      /root element missing/,
    );

    assert.deepEqual(trace, [
      {
        phase: 'mount',
        status: 'error',
        durationMs: 12,
        detail: 'root element missing',
      },
    ]);
  });

  it('formats non-Error thrown values in trace detail', async () => {
    const trace: BootTraceEntry[] = [];
    await assert.rejects(
      () => runBootPhase('start', () => { throw 'plain string'; }, undefined, { trace, now: () => 0 }),
      /plain string/,
    );
    assert.equal(trace[0]?.detail, 'plain string');
  });
});
