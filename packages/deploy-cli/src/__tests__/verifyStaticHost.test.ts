import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';

import {
  dispatchCliCommand,
  verifyBrowserSmoke,
  verifyLiveDeployment,
} from '../index.ts';
import type { VerifyDeploymentOptions } from '../index.ts';
import {
  checkBareSubpathRedirect,
  checkDeepLinkHtmlRewrite,
} from '../verify/index.ts';

async function withMockServer(
  handler: http.RequestListener,
  run: (origin: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(handler);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const origin = `http://127.0.0.1:${address.port}`;

  try {
    await run(origin);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

describe('static-host post-deploy live verification', () => {
  describe('checkBareSubpathRedirect on github-pages', () => {
    it('should accept 301 full-URL trailing-slash redirect when platform is github-pages', async () => {
      await withMockServer(
        (req, res) => {
          if (req.url === '/repo') {
            res.writeHead(301, {
              location: 'https://build-once-spa.github.io/repo/',
            });
            res.end();
            return;
          }
          res.writeHead(404);
          res.end();
        },
        async (origin) => {
          const result = await checkBareSubpathRedirect({
            origin,
            normalizedPath: '/repo/',
            requestHeaders: {},
            platform: 'github-pages',
          });

          assert.equal(result.ok, true);
          assert.match(result.detail, /^301 -> https:\/\/build-once-spa\.github\.io\/repo\/$/);
        },
      );
    });

    it('should reject mismatched redirect target when platform is github-pages', async () => {
      await withMockServer(
        (_req, res) => {
          res.writeHead(301, { location: 'https://build-once-spa.github.io/other/' });
          res.end();
        },
        async (origin) => {
          const result = await checkBareSubpathRedirect({
            origin,
            normalizedPath: '/repo/',
            requestHeaders: {},
            platform: 'github-pages',
          });

          assert.equal(result.ok, false);
          assert.match(result.detail, /Expected 301\/302 -> \/repo\//);
        },
      );
    });
  });

  describe('checkDeepLinkHtmlRewrite on github-pages', () => {
    it('should accept 404 text/html SPA fallback containing <!doctype html> when platform is github-pages', async () => {
      await withMockServer(
        (_req, res) => {
          res.writeHead(404, {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'max-age=600',
          });
          res.end('<!DOCTYPE html><html><body><div id="root"></div></body></html>');
        },
        async (origin) => {
          const result = await checkDeepLinkHtmlRewrite({
            deepUrl: `${origin}/repo/items/99`,
            requestHeaders: {},
            platform: 'github-pages',
          });

          assert.equal(result.ok, true);
          assert.match(result.detail, /^404 text\/html SPA fallback/);
        },
      );
    });

    it('should reject 404 non-HTML response when platform is github-pages', async () => {
      await withMockServer(
        (_req, res) => {
          res.writeHead(404, { 'content-type': 'text/plain' });
          res.end('Not Found');
        },
        async (origin) => {
          const result = await checkDeepLinkHtmlRewrite({
            deepUrl: `${origin}/repo/items/99`,
            requestHeaders: {},
            platform: 'github-pages',
          });

          assert.equal(result.ok, false);
          assert.match(result.detail, /Expected 200\/404 text\/html SPA document/);
        },
      );
    });
  });

  describe('verifyLiveDeployment on github-pages and manifest retries', () => {
    it('should run browser smoke against root targetUrl and pass all GitHub Pages probes', async () => {
      let smokeTargetUrl = '';

      await withMockServer(
        (req, res) => {
          if (req.url === '/repo') {
            res.writeHead(301, { location: 'https://build-once-spa.github.io/repo/' });
            res.end();
            return;
          }
          if (req.url === '/repo/version.json') {
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(
              JSON.stringify({
                releaseId: 'sha-abcdef12',
                commitSha: 'abcdef1234567890',
                ref: 'main',
                builtAt: '2026-12-18T00:00:00.000Z',
              }),
            );
            return;
          }
          if (req.url === '/repo/items/99') {
            res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
            res.end('<!doctype html><html><body>SPA 404 fallback</body></html>');
            return;
          }
          res.writeHead(200, { 'content-type': 'text/html' });
          res.end('<!doctype html><html><body>OK</body></html>');
        },
        async (origin) => {
          const report = await verifyLiveDeployment({
            url: `${origin}/repo/`,
            platform: 'github-pages',
            expectedSha: 'abcdef12',
            browserSmoke: {
              expectSelector: '[role="tablist"]',
              runner: async (input) => {
                smokeTargetUrl = input.targetUrl;
                return {
                  engine: 'custom',
                  finalUrl: input.targetUrl,
                  title: 'Clinical Portal',
                  bodyText: 'Build-Once Clinical Portal',
                  selectorFound: true,
                  consoleErrors: [],
                  pageErrors: [],
                  failedResponses: [],
                };
              },
            },
          });

          assert.equal(report.ok, true);
          assert.equal(smokeTargetUrl, `${origin}/repo/`);
          assert.equal(report.checks.every((check) => check.ok), true);
        },
      );
    });

    it('should retry version.json polling across CDN propagation lag until SHA matches', async () => {
      let manifestRequests = 0;

      await withMockServer(
        (req, res) => {
          if (req.url === '/version.json') {
            manifestRequests += 1;
            const sha = manifestRequests < 3 ? '00000000stale' : 'feedface123456';
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(
              JSON.stringify({
                releaseId: `sha-${sha.slice(0, 8)}`,
                commitSha: sha,
                ref: 'main',
                builtAt: '2026-12-18T00:00:00.000Z',
              }),
            );
            return;
          }
          res.writeHead(200, {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'public, max-age=300',
          });
          res.end('<!doctype html><html><body>OK</body></html>');
        },
        async (origin) => {
          const report = await verifyLiveDeployment({
            url: `${origin}/`,
            expectedSha: 'feedface',
            retryAttempts: 4,
            retryDelayMs: 5,
          });

          assert.equal(report.ok, true);
          assert.equal(manifestRequests, 3);
          const manifestCheck = report.checks.find((c) => c.name === 'version-manifest');
          assert.ok(manifestCheck);
          assert.match(manifestCheck.detail, /\(attempt 3\/4\)/);
        },
      );
    });

    it('should fail with attempt count after exhausting retryAttempts on stale manifest', async () => {
      let manifestRequests = 0;

      await withMockServer(
        (req, res) => {
          if (req.url === '/version.json') {
            manifestRequests += 1;
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(
              JSON.stringify({
                releaseId: 'sha-00000000',
                commitSha: '00000000stale',
                ref: 'main',
                builtAt: '2026-12-18T00:00:00.000Z',
              }),
            );
            return;
          }
          res.writeHead(200, {
            'content-type': 'text/html',
            'cache-control': 'public, max-age=300',
          });
          res.end('<!doctype html><html><body>OK</body></html>');
        },
        async (origin) => {
          const report = await verifyLiveDeployment({
            url: `${origin}/`,
            expectedSha: 'feedface',
            retryAttempts: 2,
            retryDelayMs: 5,
          });

          assert.equal(report.ok, false);
          assert.equal(manifestRequests, 2);
          const manifestCheck = report.checks.find((c) => c.name === 'version-manifest');
          assert.ok(manifestCheck);
          assert.equal(manifestCheck.ok, false);
          assert.match(manifestCheck.detail, /\(after 2 attempts\)/);
        },
      );
    });
  });

  describe('verifyBrowserSmoke ignoreUrlPatterns', () => {
    it('should ignore configured URL patterns while still flagging unexpected HTTP >= 400 responses', async () => {
      const ignored = await verifyBrowserSmoke({
        url: 'https://build-once-spa.github.io/Build-Once-SPA-Platform/',
        ignoreUrlPatterns: ['/assets/clinical-portal.js'],
        runner: async () => ({
          engine: 'custom',
          finalUrl: 'https://build-once-spa.github.io/Build-Once-SPA-Platform/',
          title: 'Clinical Portal',
          bodyText: 'Rendered',
          selectorFound: true,
          consoleErrors: [],
          pageErrors: [],
          failedResponses: [
            {
              url: 'https://build-once-spa.github.io/assets/clinical-portal.js',
              status: 404,
            },
          ],
        }),
      });
      assert.equal(ignored.ok, true);

      const unexpected = await verifyBrowserSmoke({
        url: 'https://build-once-spa.github.io/Build-Once-SPA-Platform/',
        ignoreUrlPatterns: ['/assets/clinical-portal.js'],
        runner: async () => ({
          engine: 'custom',
          finalUrl: 'https://build-once-spa.github.io/Build-Once-SPA-Platform/',
          title: 'Clinical Portal',
          bodyText: 'Rendered',
          selectorFound: true,
          consoleErrors: [],
          pageErrors: [],
          failedResponses: [
            {
              url: 'https://build-once-spa.github.io/assets/clinical-portal.js',
              status: 404,
            },
            {
              url: 'https://build-once-spa.github.io/Build-Once-SPA-Platform/assets/real-chunk.js',
              status: 404,
            },
          ],
        }),
      });
      assert.equal(unexpected.ok, false);
      const netCheck = unexpected.checks.find((c) => c.name === 'browser-network-errors');
      assert.ok(netCheck);
      assert.match(netCheck.detail, /real-chunk\.js/);
    });
  });

  describe('verify CLI flag forwarding and validation', () => {
    it('should forward --platform, --retry-attempts, --retry-delay-ms, and --ignore-url-pattern', async () => {
      let captured: VerifyDeploymentOptions | null = null;

      const res = await dispatchCliCommand(
        [
          'verify',
          '--url',
          'https://build-once-spa.github.io/Build-Once-SPA-Platform/',
          '--platform',
          'github-pages',
          '--retry-attempts',
          '12',
          '--retry-delay-ms',
          '5000',
          '--browser',
          '--expect-selector',
          '[role="tablist"]',
          '--ignore-url-pattern',
          '/assets/clinical-portal.js, /assets/mission-console.js',
        ],
        {
          serviceOverrides: {
            async verifyLiveDeployment(opts) {
              captured = opts;
              return { ok: true, targetUrl: opts.url, checks: [] };
            },
          },
        },
      );

      assert.equal(res.ok, true);
      assert.ok(captured);
      const resolved = captured as VerifyDeploymentOptions;
      assert.equal(resolved.platform, 'github-pages');
      assert.equal(resolved.retryAttempts, 12);
      assert.equal(resolved.retryDelayMs, 5000);
      assert.deepEqual(resolved.browserSmoke, {
        engine: 'auto',
        expectSelector: '[role="tablist"]',
        ignoreUrlPatterns: ['/assets/clinical-portal.js', '/assets/mission-console.js'],
      });
    });

    it('should return 400 Invalid Request for invalid --platform, --retry-attempts, or --retry-delay-ms', async () => {
      const badPlatform = await dispatchCliCommand([
        'verify',
        '--url',
        'https://example.com/',
        '--platform',
        'ftp-host',
      ]);
      assert.equal(badPlatform.statusCode, 400);
      assert.match(badPlatform.body.message, /Invalid --platform/);

      const badAttempts = await dispatchCliCommand([
        'verify',
        '--url',
        'https://example.com/',
        '--retry-attempts',
        '25',
      ]);
      assert.equal(badAttempts.statusCode, 400);
      assert.match(badAttempts.body.message, /--retry-attempts/);

      const badDelay = await dispatchCliCommand([
        'verify',
        '--url',
        'https://example.com/',
        '--retry-delay-ms',
        '-10',
      ]);
      assert.equal(badDelay.statusCode, 400);
      assert.match(badDelay.body.message, /--retry-delay-ms/);
    });
  });
});
