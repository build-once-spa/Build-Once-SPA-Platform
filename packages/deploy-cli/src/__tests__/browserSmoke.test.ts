import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_SELECTOR_TIMEOUT_MS, pollForDomSnapshot } from '../browser/selectorPoll.ts';
import { verifyBrowserSmoke } from '../browserSmoke.ts';

describe('deploy-cli browserSmoke', () => {
  it('evaluates console, page, network (ignoring favicon and ignored patterns), and DOM checks', async () => {
    const passReport = await verifyBrowserSmoke({
      url: 'https://spa.example.com/previews/pr-9/',
      previewToken: 'tok-1',
      expectSelector: '#app',
      expectText: 'Ready',
      ignoreUrlPatterns: ['/ignored.js'],
      runner: async (input) => {
        assert.ok(input.targetUrl.includes('preview_token=tok-1'));
        assert.equal(input.selectorTimeoutMs, DEFAULT_SELECTOR_TIMEOUT_MS);
        return {
          engine: 'custom',
          finalUrl: input.targetUrl,
          title: 'Demo',
          bodyText: 'App Ready',
          selectorFound: true,
          consoleErrors: [],
          pageErrors: [],
          failedResponses: [
            { url: 'https://spa.example.com/favicon.ico', status: 404 },
            { url: 'https://spa.example.com/ignored.js', status: 404 },
          ],
        };
      },
    });
    assert.equal(passReport.ok, true);

    const failReport = await verifyBrowserSmoke({
      url: 'https://spa.example.com/',
      expectSelector: '#missing',
      selectorTimeoutMs: 150,
      runner: async (input) => {
        assert.equal(input.selectorTimeoutMs, 150);
        return {
          engine: 'custom',
          finalUrl: input.targetUrl,
          title: 'Demo',
          bodyText: 'Loaded',
          selectorFound: false,
          consoleErrors: ['boom'],
          pageErrors: [],
          failedResponses: [],
        };
      },
    });
    assert.equal(failReport.ok, false);
  });

  it('passes delayed selector resolution and fails missing selector after selectorTimeoutMs', async () => {
    let delayedChecks = 0;
    const delayedPass = await verifyBrowserSmoke({
      url: 'https://example.invalid/app/',
      expectSelector: '[role="tablist"]',
      settleMs: 0,
      selectorTimeoutMs: 500,
      runner: async (input) => {
        const snapshot = await pollForDomSnapshot(
          async () => {
            delayedChecks += 1;
            return { selectorFound: delayedChecks >= 2 };
          },
          {
            expectSelector: input.expectSelector,
            selectorTimeoutMs: input.selectorTimeoutMs,
          },
        );
        return {
          engine: 'custom',
          finalUrl: input.targetUrl,
          title: 'Delayed Hydrate',
          bodyText: 'Hydrated',
          selectorFound: snapshot.selectorFound,
          consoleErrors: [],
          pageErrors: [],
          failedResponses: [],
        };
      },
    });
    assert.equal(delayedPass.ok, true);
    assert.equal(delayedChecks, 2);

    const timeoutFail = await verifyBrowserSmoke({
      url: 'https://example.invalid/app/',
      settleMs: 0,
      expectSelector: '#never-present',
      selectorTimeoutMs: 120,
      runner: async (input) => {
        const snapshot = await pollForDomSnapshot(
          async () => ({ selectorFound: false }),
          {
            expectSelector: input.expectSelector,
            selectorTimeoutMs: input.selectorTimeoutMs,
          },
        );
        return {
          engine: 'custom',
          finalUrl: input.targetUrl,
          title: 'Missing Selector',
          bodyText: 'Hydrated',
          selectorFound: snapshot.selectorFound,
          consoleErrors: [],
          pageErrors: [],
          failedResponses: [],
        };
      },
    });
    assert.equal(timeoutFail.ok, false);
    assert.match(
      timeoutFail.checks.find((c) => c.name === 'browser-dom-render')?.detail ?? '',
      /Expected selector "#never-present" not found/,
    );
  });
});
