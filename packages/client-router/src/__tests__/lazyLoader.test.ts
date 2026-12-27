import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLazyLoader } from '../lazyLoader.ts';

describe('client-router createLazyLoader', () => {
  it('deduplicates concurrent loads, caches resolved modules, and resets cleanly', async () => {
    let calls = 0;
    const loader = createLazyLoader({
      player: async () => {
        calls += 1;
        await Promise.resolve();
        return { ready: true };
      },
      settings: async () => ({ ready: false }),
    });

    const [a, b] = await Promise.all([loader.load('player'), loader.load('player')]);
    assert.strictEqual(a, b);
    assert.equal(calls, 1);
    assert.equal(loader.isLoaded('player'), true);
    assert.equal(loader.isLoaded('settings'), false);
    assert.deepEqual(loader.getLoadedKeys(), ['player']);

    const cached = await loader.load('player');
    assert.strictEqual(cached, a);
    assert.equal(calls, 1);

    loader.reset();
    assert.equal(loader.isLoaded('player'), false);
    assert.deepEqual(loader.getLoadedKeys(), []);
  });

  it('clears failed in-flight promises so subsequent retries can succeed, and handles preload errors', async () => {
    let attempt = 0;
    const preloadErrors: Array<{ key: string; message: string }> = [];
    const loader = createLazyLoader(
      {
        flaky: async () => {
          attempt += 1;
          if (attempt === 1) throw new Error('chunk 503');
          return 'ok';
        },
      },
      {
        onPreloadError: (key, err) => {
          preloadErrors.push({ key, message: err instanceof Error ? err.message : String(err) });
        },
      },
    );

    loader.preload('flaky');
    await new Promise((r) => setTimeout(r, 15));
    assert.deepEqual(preloadErrors, [{ key: 'flaky', message: 'chunk 503' }]);
    assert.equal(loader.isLoaded('flaky'), false);

    assert.equal(await loader.load('flaky'), 'ok');
    assert.equal(loader.isLoaded('flaky'), true);

    await assert.rejects(
      () => loader.load('missing' as 'flaky'),
      /Unknown lazy loader key "missing"/,
    );
  });
});
