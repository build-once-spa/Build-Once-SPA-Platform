import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { TelemetryEnvelope, TelemetrySink } from '../index.ts';

describe('@build-once-spa/contracts/telemetry', () => {
  it('supports TelemetryEnvelope and TelemetrySink contracts', async () => {
    const emitted: TelemetryEnvelope<{ latencyMs: number }>[] = [];
    const sink: TelemetrySink<{ latencyMs: number }> = {
      emit: (envelope) => { emitted.push(envelope); },
      flush: async () => undefined,
    };

    await sink.emit({
      schemaVersion: '1.0',
      eventName: 'boot.complete',
      timestampIso: '2026-01-01T00:00:00.000Z',
      severity: 'info',
      envTier: 'production',
      attributes: { coldStart: true, retries: 0 },
      payload: { latencyMs: 42 },
    });
    await sink.flush?.();

    assert.equal(emitted.length, 1);
    assert.equal(emitted[0]?.payload.latencyMs, 42);
    assert.equal(emitted[0]?.attributes?.['coldStart'], true);
  });
});
