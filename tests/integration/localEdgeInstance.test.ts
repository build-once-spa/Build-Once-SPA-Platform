import test from 'node:test';
import assert from 'node:assert/strict';

import { createLocalEdgeServer } from '#tools/local-edge-server/server';
import type { LocalEdgeServerOptions } from '#tools/local-edge-server/server';
import {
  findSystemChromeExecutable,
  verifyLiveDeployment,
} from '@build-once-spa/deploy-cli';

async function startEphemeralServer(options: LocalEdgeServerOptions = {}) {
  const server = createLocalEdgeServer(options);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  return {
    baseUrl,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

test('local edge instance serves root, PR previews, deep links, and split cache headers over HTTP', async () => {
  const instance = await startEphemeralServer();

  try {
    // 1. Root SPA deep link rewrites to /index.html with short HTML cache
    const rootDeep = await fetch(`${instance.baseUrl}/items/99`);
    assert.equal(rootDeep.status, 200);
    assert.equal(rootDeep.headers.get('x-simulated-origin-uri'), '/index.html');
    assert.match(rootDeep.headers.get('cache-control') || '', /max-age=300/);
    const rootHtml = await rootDeep.text();
    assert.match(rootHtml, /Build-Once SPA Local Edge Simulator/);

    // 2. Bare PR preview path redirects 302 -> trailing slash
    const barePreview = await fetch(`${instance.baseUrl}/previews/pr-142`, {
      redirect: 'manual',
    });
    assert.equal(barePreview.status, 302);
    assert.equal(barePreview.headers.get('location'), '/previews/pr-142/');

    // 3. PR preview deep link rewrites to /previews/pr-142/index.html with 60s cache
    const previewDeep = await fetch(`${instance.baseUrl}/previews/pr-142/items/99`);
    assert.equal(previewDeep.status, 200);
    assert.equal(
      previewDeep.headers.get('x-simulated-origin-uri'),
      '/previews/pr-142/index.html',
    );
    assert.match(previewDeep.headers.get('cache-control') || '', /max-age=60/);

    // 4. PR preview JS asset passes through with 30-min cache
    const previewAsset = await fetch(
      `${instance.baseUrl}/previews/pr-142/assets/app.js`,
    );
    assert.equal(previewAsset.status, 200);
    assert.match(previewAsset.headers.get('content-type') || '', /javascript/);
    assert.match(previewAsset.headers.get('cache-control') || '', /max-age=1800/);

    // 5. Release JS asset passes through with 1-year immutable cache
    const releaseAsset = await fetch(
      `${instance.baseUrl}/releases/v2.4.0/assets/lazy-chunk.js`,
    );
    assert.equal(releaseAsset.status, 200);
    assert.match(
      releaseAsset.headers.get('cache-control') || '',
      /max-age=31536000, immutable/,
    );
  } finally {
    await instance.close();
  }
});

test('local edge instance enforces preview access gating and TV query-token cookie bootstrap over HTTP', async () => {
  const instance = await startEphemeralServer({
    previewAccessControl: {
      allowedTokens: ['local-qa-token'],
    },
  });

  try {
    // Unauthenticated preview blocked with 403
    const denied = await fetch(`${instance.baseUrl}/previews/pr-142/items/99`);
    assert.equal(denied.status, 403);

    // Public root still returns 200
    const rootOk = await fetch(`${instance.baseUrl}/`);
    assert.equal(rootOk.status, 200);

    // Query bootstrap returns 302, strips token, and sets HttpOnly cookie
    const bootstrap = await fetch(
      `${instance.baseUrl}/previews/pr-142?preview_token=local-qa-token&mode=tv`,
      { redirect: 'manual' },
    );
    assert.equal(bootstrap.status, 302);
    assert.equal(bootstrap.headers.get('location'), '/previews/pr-142/?mode=tv');
    const setCookie = bootstrap.headers.get('set-cookie') || '';
    assert.match(setCookie, /spa_preview_token=local-qa-token/);
    assert.match(setCookie, /HttpOnly/);

    // Subsequent deep-link request with the cookie succeeds with 200
    const cookiePair = setCookie.split(';', 1)[0] ?? '';
    const authed = await fetch(`${instance.baseUrl}/previews/pr-142/items/99`, {
      headers: { cookie: cookiePair },
    });
    assert.equal(authed.status, 200);
    assert.equal(
      authed.headers.get('x-simulated-origin-uri'),
      '/previews/pr-142/index.html',
    );
  } finally {
    await instance.close();
  }
});

test('local edge instance routes canary vs stable manifests over HTTP', async () => {
  const instance = await startEphemeralServer({
    canary: {
      canaryReleasePath: '/releases/v2.5.0-rc1',
      rolloutPercentage: 0,
    },
  });

  try {
    const stableRes = await fetch(`${instance.baseUrl}/version.json`);
    assert.equal(stableRes.status, 200);
    const stableManifest = await stableRes.json();
    assert.equal(stableManifest.channel, 'stable');

    const canaryRes = await fetch(
      `${instance.baseUrl}/version.json?release=canary`,
    );
    assert.equal(canaryRes.status, 200);
    assert.equal(
      canaryRes.headers.get('x-simulated-origin-uri'),
      '/releases/v2.5.0-rc1/version.json',
    );
    const canaryManifest = await canaryRes.json();
    assert.equal(canaryManifest.channel, 'canary');
    assert.equal(canaryManifest.releaseId, 'v2.5.0-rc1');
  } finally {
    await instance.close();
  }
});

test('deploy-cli verifyLiveDeployment passes against gated local PR preview and catches SHA mismatches', async () => {
  const instance = await startEphemeralServer({
    previewAccessControl: {
      allowedTokens: ['verify-secret'],
    },
  });

  try {
    const passReport = await verifyLiveDeployment({
      url: `${instance.baseUrl}/previews/pr-142/`,
      expectedSha: '1111aaaa',
      previewToken: 'verify-secret',
    });

    assert.equal(passReport.ok, true);
    assert.equal(passReport.checks.length, 4);
    assert.equal(passReport.manifest?.releaseId, 'v2.4.0-stable');

    const failReport = await verifyLiveDeployment({
      url: `${instance.baseUrl}/previews/pr-142/`,
      expectedSha: 'deadbeef',
      previewToken: 'verify-secret',
    });

    assert.equal(failReport.ok, false);
    const manifestCheck = failReport.checks.find((c) => c.name === 'version-manifest');
    assert.equal(manifestCheck?.ok, false);
    assert.match(manifestCheck?.detail || '', /SHA mismatch/);
  } finally {
    await instance.close();
  }
});

test('deploy-cli verifyLiveDeployment layers headless browser smoke checks against local edge simulator', async (t) => {
  if (!findSystemChromeExecutable()) {
    t.skip('No local Chrome/Chromium executable available in this environment');
    return;
  }

  const instance = await startEphemeralServer({
    previewAccessControl: {
      allowedTokens: ['browser-smoke-token'],
    },
  });

  try {
    const report = await verifyLiveDeployment({
      url: `${instance.baseUrl}/previews/pr-142/`,
      expectedSha: '1111aaaa',
      previewToken: 'browser-smoke-token',
      browserSmoke: {
        engine: 'chrome',
        expectSelector: '#diagnostics',
        expectText: '/previews/pr-142',
        settleMs: 400,
      },
    });

    assert.equal(report.ok, true, JSON.stringify(report.checks, null, 2));
    const consoleCheck = report.checks.find((c) => c.name === 'browser-console-errors');
    const domCheck = report.checks.find((c) => c.name === 'browser-dom-render');
    assert.equal(consoleCheck?.ok, true);
    assert.equal(domCheck?.ok, true);
  } finally {
    await instance.close();
  }
});
