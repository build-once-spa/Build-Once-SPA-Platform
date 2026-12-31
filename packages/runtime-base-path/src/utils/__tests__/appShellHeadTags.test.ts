import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildAppShellHeadFragments, escapeAttr, resolveSafeId } from '../appShellHeadTags.ts';

describe('appShellHeadTags', () => {
  it('escapes HTML attribute characters and validates DOM ids', () => {
    assert.equal(escapeAttr('a&"<b>'), 'a&amp;&quot;&lt;b&gt;');
    assert.equal(resolveSafeId('#portal-root', 'app', 'rootSelector'), 'portal-root');
    assert.equal(resolveSafeId(undefined, 'app', 'rootSelector'), 'app');
    assert.throws(() => resolveSafeId('1bad', 'app', 'styleId'), /Invalid styleId/);
  });

  it('builds CSP-nonced headStart and manifest/preload headEnd fragments', () => {
    const { headStart, headEnd } = buildAppShellHeadFragments(
      '<html><head></head><body></body></html>',
      {
        mode: 'delayed',
        themeStorageKey: 'bos-theme',
        cspNonce: 'nonce-xyz123',
        manifestHref: '/pr-42/app/manifest.webmanifest',
        manifestCrossOrigin: 'use-credentials',
        modulePreloads: ['/pr-42/app/assets/main.js'],
      },
      'app',
      'build-once-app-shell-css',
    );

    assert.ok(headStart.includes('<script nonce="nonce-xyz123">'));
    assert.ok(headStart.includes('<style id="build-once-app-shell-css" nonce="nonce-xyz123">'));
    assert.ok(
      headEnd.includes('<link rel="manifest" href="/pr-42/app/manifest.webmanifest" crossorigin="use-credentials" />'),
    );
    assert.ok(headEnd.includes('<link rel="modulepreload" href="/pr-42/app/assets/main.js" />'));
  });
});
