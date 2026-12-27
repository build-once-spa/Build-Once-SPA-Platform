import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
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
      runner: async (input) => ({
        engine: 'custom',
        finalUrl: input.targetUrl,
        title: 'Demo',
        bodyText: 'Loaded',
        selectorFound: false,
        consoleErrors: ['boom'],
        pageErrors: [],
        failedResponses: [],
      }),
    });
    assert.equal(failReport.ok, false);
  });
});
