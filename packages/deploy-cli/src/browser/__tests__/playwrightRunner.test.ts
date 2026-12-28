import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runWithPlaywright, type PlaywrightModuleLike } from '../playwrightRunner.ts';

function createFakePlaywright(evaluations: ReadonlyArray<boolean>): {
  module: PlaywrightModuleLike;
  getEvalCount: () => number;
  isClosed: () => boolean;
} {
  let evalCount = 0;
  let closed = false;

  const module: PlaywrightModuleLike = {
    chromium: {
      launch: async () => ({
        newPage: async () => ({
          on: () => undefined,
          goto: async () => undefined,
          waitForTimeout: async () => undefined,
          evaluate: async <T>() => {
            const found = evaluations[Math.min(evalCount, evaluations.length - 1)] ?? false;
            evalCount += 1;
            const payload = {
              title: 'OpenClient Demo',
              bodyText: 'Media Ready',
              selectorFound: found,
            };
            return payload as T;
          },
          url: () => 'https://example.invalid/app/',
        }),
        close: async () => {
          closed = true;
        },
      }),
    },
  };

  return {
    module,
    getEvalCount: () => evalCount,
    isClosed: () => closed,
  };
}

describe('deploy-cli playwrightRunner', () => {
  it('returns undefined gracefully when optional playwright packages are absent', async () => {
    const result = await runWithPlaywright({
      targetUrl: 'https://spa.example.com/',
      timeoutMs: 1000,
      settleMs: 0,
    });
    assert.equal(result === undefined || result.engine === 'playwright', true);
  });

  it('polls until delayed selector resolves cleanly and closes browser', async () => {
    const fake = createFakePlaywright([false, false, true]);
    const result = await runWithPlaywright(
      {
        targetUrl: 'https://example.invalid/app/',
        expectSelector: '[role="tablist"]',
        timeoutMs: 2000,
        settleMs: 0,
        selectorTimeoutMs: 500,
      },
      { loadPlaywright: async () => fake.module },
    );

    assert.ok(result);
    assert.equal(result.engine, 'playwright');
    assert.equal(result.selectorFound, true);
    assert.equal(fake.getEvalCount(), 3);
    assert.equal(fake.isClosed(), true);
  });

  it('returns selectorFound=false after selectorTimeoutMs elapses when selector stays missing', async () => {
    const fake = createFakePlaywright([false]);
    const result = await runWithPlaywright(
      {
        targetUrl: 'https://example.invalid/app/',
        expectSelector: '#missing',
        timeoutMs: 2000,
        settleMs: 0,
        selectorTimeoutMs: 120,
      },
      { loadPlaywright: async () => fake.module },
    );

    assert.ok(result);
    assert.equal(result.selectorFound, false);
    assert.ok(fake.getEvalCount() >= 2);
    assert.equal(fake.isClosed(), true);
  });

  it('still evaluates once when settleMs and selectorTimeoutMs are both 0', async () => {
    const fake = createFakePlaywright([false]);
    const result = await runWithPlaywright(
      {
        targetUrl: 'https://example.invalid/app/',
        expectSelector: '#immediate',
        timeoutMs: 1000,
        settleMs: 0,
        selectorTimeoutMs: 0,
      },
      { loadPlaywright: async () => fake.module },
    );

    assert.ok(result);
    assert.equal(result.selectorFound, false);
    assert.equal(fake.getEvalCount(), 1);
  });
});
