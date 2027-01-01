import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { composePrepareSteps, pickBootPassthroughOptions } from '../index.ts';
import type { BootTraceEntry, PageHideTargetLike, SpaBootPassthroughOptions } from '../index.ts';

describe('app-boot presetHelpers', () => {
  it('pickBootPassthroughOptions forwards the 6 passthrough options', () => {
    const trace: BootTraceEntry[] = [];
    const target: PageHideTargetLike = {
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    const env = (): { readonly ok: boolean } => ({ ok: true });
    const start = (): void => undefined;
    const dispose = (): void => undefined;
    const onPhase = (entry: BootTraceEntry): void => {
      trace.push(entry);
    };
    const now = (): number => 123;

    const input = {
      env,
      start,
      dispose,
      onPhase,
      pageHideTarget: target,
      now,
      extra: 'ignored',
    };

    const picked: SpaBootPassthroughOptions<{ readonly ok: boolean }> =
      pickBootPassthroughOptions(input);
    assert.deepEqual(picked, {
      env,
      start,
      dispose,
      onPhase,
      pageHideTarget: target,
      now,
    });
    assert.equal('extra' in picked, false);
  });

  it('composePrepareSteps runs defined steps sequentially and skips undefined', async () => {
    const order: string[] = [];
    const composed = composePrepareSteps(
      undefined,
      async () => {
        await Promise.resolve();
        order.push('first');
      },
      undefined,
      () => {
        order.push('second');
      },
    );

    await composed();
    assert.deepEqual(order, ['first', 'second']);
  });
});
