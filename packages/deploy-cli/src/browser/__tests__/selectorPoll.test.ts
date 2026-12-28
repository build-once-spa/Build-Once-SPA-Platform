import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pollForDomSnapshot } from '../selectorPoll.ts';

describe('browser/selectorPoll', () => {
  it('polls every 100ms until expectSelector matches', async () => {
    let clockMs = 1000;
    const sleeps: number[] = [];
    let attempts = 0;

    const result = await pollForDomSnapshot(
      async () => {
        attempts += 1;
        return { selectorFound: attempts >= 3, attempts };
      },
      {
        expectSelector: '[role="tablist"]',
        selectorTimeoutMs: 500,
        sleep: async (ms) => {
          sleeps.push(ms);
          clockMs += ms;
        },
        now: () => clockMs,
      },
    );

    assert.equal(result.selectorFound, true);
    assert.equal(attempts, 3);
    assert.deepEqual(sleeps, [100, 100]);
  });

  it('stops polling once selectorTimeoutMs elapses and returns selectorFound=false', async () => {
    let clockMs = 0;
    const sleeps: number[] = [];
    let attempts = 0;

    const result = await pollForDomSnapshot(
      async () => {
        attempts += 1;
        return { selectorFound: false };
      },
      {
        expectSelector: '#never-mounts',
        selectorTimeoutMs: 250,
        sleep: async (ms) => {
          sleeps.push(ms);
          clockMs += ms;
        },
        now: () => clockMs,
      },
    );

    assert.equal(result.selectorFound, false);
    assert.equal(attempts, 4);
    assert.deepEqual(sleeps, [100, 100, 50]);
  });

  it('still evaluates once cleanly when selectorTimeoutMs is 0 or expectSelector is absent', async () => {
    let zeroTimeoutCalls = 0;
    const zeroTimeoutResult = await pollForDomSnapshot(
      async () => {
        zeroTimeoutCalls += 1;
        return { selectorFound: false };
      },
      {
        expectSelector: '#delayed',
        selectorTimeoutMs: 0,
      },
    );
    assert.equal(zeroTimeoutCalls, 1);
    assert.equal(zeroTimeoutResult.selectorFound, false);

    let noSelectorCalls = 0;
    const noSelectorResult = await pollForDomSnapshot(
      async () => {
        noSelectorCalls += 1;
        return { selectorFound: true };
      },
      { selectorTimeoutMs: 500 },
    );
    assert.equal(noSelectorCalls, 1);
    assert.equal(noSelectorResult.selectorFound, true);
  });
});
