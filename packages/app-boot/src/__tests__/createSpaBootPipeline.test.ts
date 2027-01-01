import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSpaBootPipeline } from '../index.ts';
import type { BootTraceEntry, PageHideListener, PageHideTargetLike } from '../index.ts';

const createMockPageHideTarget = (): PageHideTargetLike & {
  triggerPageHide: (event?: unknown) => void;
  listenerCount: () => number;
} => {
  const listeners = new Set<PageHideListener>();
  return {
    addEventListener: (type, listener) => {
      if (type === 'pagehide') listeners.add(listener);
    },
    removeEventListener: (type, listener) => {
      if (type === 'pagehide') listeners.delete(listener);
    },
    triggerPageHide: (event) => {
      for (const listener of [...listeners]) listener(event);
    },
    listenerCount: () => listeners.size,
  };
};

describe('app-boot createSpaBootPipeline', () => {
  it('executes all 7 phases in deterministic order with typed context passing and boot trace', async () => {
    const order: string[] = [];
    const hookEntries: BootTraceEntry[] = [];
    let tick = 0;

    const pipeline = createSpaBootPipeline({
      now: () => {
        tick += 5;
        return tick;
      },
      onPhase: (entry) => hookEntries.push(entry),
      env: ({ onDispose }) => {
        order.push('env');
        onDispose(() => { order.push('dispose:env'); });
        return { apiUrl: 'https://api.example.test' };
      },
      prepare: ({ env, onDispose }) => {
        const apiUrl: string = env.apiUrl;
        order.push(`prepare:${apiUrl}`);
        onDispose(() => { order.push('dispose:prepare'); });
        return { basePath: '/app' };
      },
      services: ({ env, prepared, onDispose }) => {
        const apiUrl: string = env.apiUrl;
        const basePath: string = prepared.basePath;
        order.push(`services:${apiUrl}:${basePath}`);
        onDispose(() => { order.push('dispose:services'); });
        return { client: 'ok' };
      },
      mount: ({ services, onDispose }) => {
        const client: string = services.client;
        order.push(`mount:${client}`);
        onDispose(() => { order.push('dispose:mount'); });
        return { rootId: 'app-root' };
      },
      preloadRoute: ({ env, prepared, services, mounted }) => {
        const check: [string, string, string, string] = [
          env.apiUrl,
          prepared.basePath,
          services.client,
          mounted.rootId,
        ];
        order.push(`preloadRoute:${check[3]}`);
      },
      start: ({ mounted }) => {
        const rootId: string = mounted.rootId;
        order.push(`start:${rootId}`);
      },
      dispose: ({ mounted }) => {
        order.push(`dispose:hook:${mounted?.rootId ?? 'none'}`);
      },
    });

    const handle = await pipeline.boot();
    const handleEnv: string = handle.env.apiUrl;
    const handlePrepared: string = handle.prepared.basePath;
    const handleServices: string = handle.services.client;
    const handleMounted: string = handle.mounted.rootId;
    assert.deepEqual([handleEnv, handlePrepared, handleServices, handleMounted], [
      'https://api.example.test',
      '/app',
      'ok',
      'app-root',
    ]);
    assert.deepEqual(order, [
      'env',
      'prepare:https://api.example.test',
      'services:https://api.example.test:/app',
      'mount:ok',
      'preloadRoute:app-root',
      'start:app-root',
    ]);
    assert.equal(handle.isDisposed(), false);
    assert.equal(handle.getBootTrace().length, 6);

    await handle.dispose();
    await handle.dispose(); // idempotent

    assert.equal(handle.isDisposed(), true);
    assert.deepEqual(order.slice(6), [
      'dispose:hook:app-root',
      'dispose:mount',
      'dispose:services',
      'dispose:prepare',
      'dispose:env',
    ]);

    const trace = handle.getBootTrace();
    assert.deepEqual(
      trace.map((e) => [e.phase, e.status]),
      [
        ['env', 'ok'],
        ['prepare', 'ok'],
        ['services', 'ok'],
        ['mount', 'ok'],
        ['preloadRoute', 'ok'],
        ['start', 'ok'],
        ['dispose', 'ok'],
      ],
    );
    assert.deepEqual(hookEntries, trace);
  });

  it('propagates phase errors, records error trace, and runs LIFO disposal for completed phases', async () => {
    const cleaned: string[] = [];

    const pipeline = createSpaBootPipeline({
      env: ({ onDispose }) => {
        onDispose(() => { cleaned.push('env'); });
        return { mode: 'test' };
      },
      prepare: ({ onDispose }) => {
        onDispose(() => { cleaned.push('prepare'); });
        return { ready: true };
      },
      services: () => {
        throw new Error('service init failed');
      },
    });

    await assert.rejects(() => pipeline.boot(), /service init failed/);
    assert.deepEqual(cleaned, ['prepare', 'env']);

    const trace = pipeline.getBootTrace();
    assert.deepEqual(
      trace.map((e) => [e.phase, e.status]),
      [
        ['env', 'ok'],
        ['prepare', 'ok'],
        ['services', 'error'],
        ['dispose', 'ok'],
      ],
    );
    assert.equal(trace[2]?.detail, 'service init failed');
  });

  it('wires pagehide listener in browser-like target and detaches on dispose', async () => {
    const target = createMockPageHideTarget();
    let disposedCount = 0;

    const pipeline = createSpaBootPipeline({
      pageHideTarget: target,
      env: ({ onDispose }) => {
        onDispose(() => { disposedCount += 1; });
        return 'ok';
      },
    });

    const handle = await pipeline.boot();
    assert.equal(target.listenerCount(), 1);

    target.triggerPageHide();
    await new Promise((resolve) => setTimeout(resolve, 10));

    assert.equal(disposedCount, 1);
    assert.equal(handle.isDisposed(), true);
    assert.equal(target.listenerCount(), 0);
  });

  it('skips pagehide dispose when event.persisted is true (bfcache) and disposes in LIFO order when persisted is false', async () => {
    const target = createMockPageHideTarget();
    const order: string[] = [];

    const pipeline = createSpaBootPipeline({
      pageHideTarget: target,
      env: ({ onDispose }) => {
        onDispose(() => { order.push('env'); });
        return 'env';
      },
      mount: ({ onDispose }) => {
        onDispose(() => { order.push('mount'); });
        return 'mount';
      },
    });

    const handle = await pipeline.boot();
    assert.equal(target.listenerCount(), 1);

    target.triggerPageHide({ persisted: true });
    await new Promise((resolve) => setTimeout(resolve, 10));

    assert.deepEqual(order, []);
    assert.equal(handle.isDisposed(), false);
    assert.equal(target.listenerCount(), 1);

    target.triggerPageHide({ persisted: false });
    await new Promise((resolve) => setTimeout(resolve, 10));

    assert.deepEqual(order, ['mount', 'env']);
    assert.equal(handle.isDisposed(), true);
    assert.equal(target.listenerCount(), 0);
  });

  it('supports optional TEnv = Foo | undefined and preserves partial BootDisposeContext on early throw', async () => {
    interface OptionalEnv {
      readonly flag: boolean;
    }

    const seenDispose: Array<{
      env: OptionalEnv | undefined;
      prepared: { readonly step: number } | undefined;
      services: undefined;
      mounted: undefined;
    }> = [];

    const pipeline = createSpaBootPipeline<OptionalEnv | undefined, { readonly step: number }>({
      env: () => undefined,
      prepare: ({ env }) => {
        const flag: boolean | undefined = env?.flag;
        return { step: flag ? 1 : 0 };
      },
      services: () => {
        throw new Error('boom before services');
      },
      dispose: (ctx) => {
        seenDispose.push({
          env: ctx.env,
          prepared: ctx.prepared,
          services: ctx.services,
          mounted: ctx.mounted,
        });
      },
    });

    await assert.rejects(() => pipeline.boot(), /boom before services/);
    assert.deepEqual(seenDispose, [
      {
        env: undefined,
        prepared: { step: 0 },
        services: undefined,
        mounted: undefined,
      },
    ]);
  });

  it('skips omitted phases cleanly in SSR/Node without document', async () => {
    const pipeline = createSpaBootPipeline();
    const handle = await pipeline.boot();
    const emptyEnv: undefined = handle.env;
    const emptyPrepared: undefined = handle.prepared;
    const emptyServices: undefined = handle.services;
    const emptyMounted: undefined = handle.mounted;
    assert.deepEqual([emptyEnv, emptyPrepared, emptyServices, emptyMounted], [
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    await handle.dispose();

    assert.deepEqual(
      handle.getBootTrace().map((e) => [e.phase, e.status]),
      [
        ['env', 'skipped'],
        ['prepare', 'skipped'],
        ['services', 'skipped'],
        ['mount', 'skipped'],
        ['preloadRoute', 'skipped'],
        ['start', 'skipped'],
        ['dispose', 'skipped'],
      ],
    );
  });

  it('tracks .dispose() and .unmount() resources in LIFO order via ctx.track() and handle.track()', async () => {
    const order: string[] = [];

    const pipeline = createSpaBootPipeline({
      services: ({ track }) => {
        const svc = track({
          label: 'svc',
          dispose: async () => {
            order.push('dispose:svc');
          },
        });
        return svc;
      },
      mount: ({ track }) => {
        const widget = track({
          id: 'widget',
          unmount: () => {
            order.push('unmount:widget');
          },
        });
        return widget;
      },
    });

    const handle = await pipeline.boot();
    assert.equal(handle.services.label, 'svc');
    assert.equal(handle.mounted.id, 'widget');

    const late = handle.track({
      name: 'late',
      dispose: () => {
        order.push('dispose:late');
      },
    });
    assert.equal(late.name, 'late');

    await handle.dispose();
    assert.deepEqual(order, ['dispose:late', 'unmount:widget', 'dispose:svc']);
  });

  it('unwinds ctx.track() resources in LIFO order when a subsequent phase throws', async () => {
    const order: string[] = [];

    const pipeline = createSpaBootPipeline({
      env: ({ track }) =>
        track({
          dispose: () => {
            order.push('dispose:env');
          },
        }),
      prepare: ({ track }) =>
        track({
          unmount: () => {
            order.push('unmount:prepare');
          },
        }),
      services: () => {
        throw new Error('services exploded');
      },
    });

    await assert.rejects(() => pipeline.boot(), /services exploded/);
    assert.deepEqual(order, ['unmount:prepare', 'dispose:env']);
  });
});
