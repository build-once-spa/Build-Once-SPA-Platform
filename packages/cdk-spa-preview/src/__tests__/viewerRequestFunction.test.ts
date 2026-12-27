import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import { createViewerRequestFunctionCode } from '../viewerRequestSource.ts';
import type { ViewerRequestFunctionOptions } from '../viewerRequestSource.ts';

interface CfValueEntry {
  value: string;
}

interface CfCookieEntry {
  value: string;
  attributes: string;
}

interface CfViewerRequestEvent {
  viewer?: { ip: string };
  request: {
    uri: string;
    querystring?: Record<string, CfValueEntry>;
    headers?: Record<string, CfValueEntry>;
    cookies?: Record<string, CfValueEntry>;
  };
}

interface CfHandlerResult {
  uri?: string;
  statusCode?: number;
  headers?: Record<string, CfValueEntry>;
  cookies?: Record<string, CfCookieEntry>;
}

type ViewerRequestHandler = (event: CfViewerRequestEvent) => CfHandlerResult;

function compileHandler(
  subpathRoots?: readonly string[] | ViewerRequestFunctionOptions,
): ViewerRequestHandler {
  const source = createViewerRequestFunctionCode(subpathRoots);
  const sandbox: { __handler?: ViewerRequestHandler } = {};
  const context = vm.createContext(sandbox);
  vm.runInContext(`${source}\nthis.__handler = handler;`, context);
  assert.ok(sandbox.__handler, 'Expected compiled viewer-request handler');
  return sandbox.__handler;
}

test('CloudFront viewer-request redirects bare subpath mount to trailing slash', () => {
  const handler = compileHandler();

  const response = handler({
    request: {
      uri: '/previews/pr-142',
      querystring: { tab: { value: 'metrics' } },
    },
  });

  assert.equal(response.statusCode, 302);
  assert.equal(response.headers?.['location']?.value, '/previews/pr-142/?tab=metrics');
});

test('CloudFront viewer-request rewrites subpath deep links to subpath index.html', () => {
  const handler = compileHandler();

  const previewRoot = handler({ request: { uri: '/previews/pr-142/' } });
  assert.equal(previewRoot.uri, '/previews/pr-142/index.html');

  const previewDeep = handler({
    request: { uri: '/previews/pr-142/items/99/details' },
  });
  assert.equal(previewDeep.uri, '/previews/pr-142/index.html');

  const releaseDeep = handler({
    request: { uri: '/releases/v2.4.0-a1b2c3d/settings/profile' },
  });
  assert.equal(releaseDeep.uri, '/releases/v2.4.0-a1b2c3d/index.html');
});

test('CloudFront viewer-request passes static assets through unchanged', () => {
  const handler = compileHandler();

  const previewChunk = handler({
    request: { uri: '/previews/pr-142/assets/main.1a2b3c4d.js' },
  });
  assert.equal(previewChunk.uri, '/previews/pr-142/assets/main.1a2b3c4d.js');

  const previewManifest = handler({
    request: { uri: '/previews/pr-142/version.json' },
  });
  assert.equal(previewManifest.uri, '/previews/pr-142/version.json');

  const rootAsset = handler({
    request: { uri: '/assets/vendor.99887766.chunk.js' },
  });
  assert.equal(rootAsset.uri, '/assets/vendor.99887766.chunk.js');
});

test('CloudFront viewer-request handles root-mounted deep links and custom subpath roots', () => {
  const handler = compileHandler(['previews', 'releases', 'partners']);

  const rootHome = handler({ request: { uri: '/' } });
  assert.equal(rootHome.uri, '/index.html');

  const rootDeep = handler({ request: { uri: '/items/99' } });
  assert.equal(rootDeep.uri, '/index.html');

  const customPartner = handler({
    request: { uri: '/partners/oem-a/catalog/12' },
  });
  assert.equal(customPartner.uri, '/partners/oem-a/index.html');
});

test('preview access gating blocks unauthorized /previews/* while keeping root and /releases/* public', () => {
  const handler = compileHandler({
    previewAccessControl: {
      allowedTokens: ['qa-secret-token'],
      allowedIps: ['198.51.100.42'],
    },
  });

  // Unauthorized preview request -> 403
  const blocked = handler({
    viewer: { ip: '203.0.113.10' },
    request: { uri: '/previews/pr-142/items/99' },
  });
  assert.equal(blocked.statusCode, 403);
  assert.equal(blocked.headers?.['cache-control']?.value, 'no-store');

  // Public production root & pinned releases remain unaffected
  const publicRoot = handler({
    viewer: { ip: '203.0.113.10' },
    request: { uri: '/items/99' },
  });
  assert.equal(publicRoot.uri, '/index.html');

  const publicRelease = handler({
    viewer: { ip: '203.0.113.10' },
    request: { uri: '/releases/v2.4.0/items/99' },
  });
  assert.equal(publicRelease.uri, '/releases/v2.4.0/index.html');

  // Header token allowed
  const byHeader = handler({
    viewer: { ip: '203.0.113.10' },
    request: {
      uri: '/previews/pr-142/items/99',
      headers: { 'x-preview-token': { value: 'qa-secret-token' } },
    },
  });
  assert.equal(byHeader.uri, '/previews/pr-142/index.html');

  // Cookie token allowed
  const byCookie = handler({
    viewer: { ip: '203.0.113.10' },
    request: {
      uri: '/previews/pr-142/assets/app.1234.js',
      cookies: { spa_preview_token: { value: 'qa-secret-token' } },
    },
  });
  assert.equal(byCookie.uri, '/previews/pr-142/assets/app.1234.js');

  // QA lab allowlisted IP allowed without token
  const byIp = handler({
    viewer: { ip: '198.51.100.42' },
    request: { uri: '/previews/pr-142/' },
  });
  assert.equal(byIp.uri, '/previews/pr-142/index.html');

  // Smart TV-friendly query bootstrap sets HttpOnly cookie and strips token via 302
  const byQuery = handler({
    viewer: { ip: '203.0.113.10' },
    request: {
      uri: '/previews/pr-142',
      querystring: {
        preview_token: { value: 'qa-secret-token' },
        tab: { value: 'playback' },
      },
    },
  });
  assert.equal(byQuery.statusCode, 302);
  assert.equal(byQuery.headers?.['location']?.value, '/previews/pr-142/?tab=playback');
  assert.equal(byQuery.cookies?.['spa_preview_token']?.value, 'qa-secret-token');
  assert.match(byQuery.cookies?.['spa_preview_token']?.attributes ?? '', /HttpOnly; Secure/);
});

test('canary edge routing supports overrides, sticky cookies, deterministic percentage split, and never hijacks previews', () => {
  const zeroPctHandler = compileHandler({
    canary: {
      canaryReleasePath: '/releases/v2.5.0-rc1',
      rolloutPercentage: 0,
    },
  });

  // 0% stays on stable root
  assert.equal(
    zeroPctHandler({ viewer: { ip: '203.0.113.5' }, request: { uri: '/items/99' } }).uri,
    '/index.html',
  );
  // Explicit query override forces canary for both HTML deep links and assets
  assert.equal(
    zeroPctHandler({
      viewer: { ip: '203.0.113.5' },
      request: { uri: '/items/99', querystring: { release: { value: 'canary' } } },
    }).uri,
    '/releases/v2.5.0-rc1/index.html',
  );
  assert.equal(
    zeroPctHandler({
      viewer: { ip: '203.0.113.5' },
      request: {
        uri: '/assets/main.1a2b.js',
        cookies: { spa_release_channel: { value: 'canary' } },
      },
    }).uri,
    '/releases/v2.5.0-rc1/assets/main.1a2b.js',
  );

  // 100% routes to canary unless overridden back to stable
  const fullPctHandler = compileHandler({
    canary: {
      canaryReleasePath: '/releases/v2.5.0-rc1',
      rolloutPercentage: 100,
    },
  });
  assert.equal(
    fullPctHandler({ viewer: { ip: '203.0.113.5' }, request: { uri: '/' } }).uri,
    '/releases/v2.5.0-rc1/index.html',
  );
  assert.equal(
    fullPctHandler({
      viewer: { ip: '203.0.113.5' },
      request: { uri: '/', querystring: { release: { value: 'stable' } } },
    }).uri,
    '/index.html',
  );
  // Previews are never hijacked by canary config
  assert.equal(
    fullPctHandler({
      viewer: { ip: '203.0.113.5' },
      request: { uri: '/previews/pr-142/items/99' },
    }).uri,
    '/previews/pr-142/index.html',
  );

  // 50% deterministic split across 200 distinct viewer IPs
  const halfPctHandler = compileHandler({
    canary: {
      canaryReleasePath: '/releases/v2.5.0-rc1',
      rolloutPercentage: 50,
    },
  });
  let canaryCount = 0;
  for (let i = 0; i < 200; i += 1) {
    const ip = `198.51.100.${i}`;
    const first = halfPctHandler({ viewer: { ip }, request: { uri: '/' } }).uri;
    const second = halfPctHandler({ viewer: { ip }, request: { uri: '/' } }).uri;
    assert.equal(first, second); // Deterministic per viewer IP
    if (first === '/releases/v2.5.0-rc1/index.html') {
      canaryCount += 1;
    }
  }
  assert.ok(canaryCount > 60 && canaryCount < 140, `Expected ~50% canary split, got ${canaryCount}/200`);
});
