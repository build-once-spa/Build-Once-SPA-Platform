import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { CdpSession } from '../cdpSession.ts';
import {
  collectCdpSmokeObservation,
  findSystemChromeExecutable,
  runWithSystemChromeCdp,
} from '../chromeCdpRunner.ts';

function createMockCdpSession(selectorSequence: ReadonlyArray<boolean>): {
  session: CdpSession;
  getEvalCalls: () => number;
} {
  let evalCalls = 0;
  const session: CdpSession = {
    send: async (method) => {
      if (method !== 'Runtime.evaluate') return {};
      const selectorFound =
        selectorSequence[Math.min(evalCalls, selectorSequence.length - 1)] ?? false;
      evalCalls += 1;
      return {
        result: {
          value: {
            finalUrl: 'https://example.invalid/app/',
            title: 'Mock Chrome App',
            bodyText: 'Hydrated Body',
            selectorFound,
          },
        },
      };
    },
    waitForLoad: async () => undefined,
    consoleErrors: [],
    pageErrors: [],
    failedResponses: [],
    close: () => undefined,
  };
  return { session, getEvalCalls: () => evalCalls };
}

describe('deploy-cli chromeCdpRunner', () => {
  it('resolves CHROME_PATH when executable exists on disk and exposes runWithSystemChromeCdp', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-chrome-'));
    const orig = process.env['CHROME_PATH'];
    try {
      const fakeBin = path.join(dir, 'chrome');
      fs.writeFileSync(fakeBin, '');
      process.env['CHROME_PATH'] = fakeBin;
      assert.equal(findSystemChromeExecutable(), fakeBin);
      assert.equal(typeof runWithSystemChromeCdp, 'function');
    } finally {
      if (orig === undefined) delete process.env['CHROME_PATH'];
      else process.env['CHROME_PATH'] = orig;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('polls until delayed selector resolves cleanly over CDP', async () => {
    const mock = createMockCdpSession([false, false, true]);
    const observation = await collectCdpSmokeObservation(mock.session, {
      targetUrl: 'https://example.invalid/app/',
      expectSelector: '[role="tablist"]',
      timeoutMs: 2000,
      settleMs: 0,
      selectorTimeoutMs: 500,
    });

    assert.equal(observation.engine, 'chrome');
    assert.equal(observation.selectorFound, true);
    assert.equal(mock.getEvalCalls(), 3);
  });

  it('stops polling and returns selectorFound=false when selectorTimeoutMs elapses', async () => {
    const mock = createMockCdpSession([false]);
    const observation = await collectCdpSmokeObservation(mock.session, {
      targetUrl: 'https://example.invalid/app/',
      expectSelector: '#missing',
      timeoutMs: 2000,
      settleMs: 0,
      selectorTimeoutMs: 120,
    });

    assert.equal(observation.selectorFound, false);
    assert.ok(mock.getEvalCalls() >= 2);
  });
});
