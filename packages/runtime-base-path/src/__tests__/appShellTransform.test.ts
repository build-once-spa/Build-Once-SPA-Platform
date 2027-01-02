import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { APP_SHELL_MODES, transformAppShellHtml } from '../index.ts';

const BASE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Demo</title>
  </head>
  <body>
    <div id="app"></div>
  </body>
</html>`;

describe('runtime-base-path appShellTransform', () => {
  it('supports all three explicit modes', () => {
    assert.deepEqual(APP_SHELL_MODES, ['prerender', 'delayed', 'canvas-only']);
  });

  it('prerender mode injects 0ms FCP HTML, optional critical CSS, and modulepreload links without boot timer', () => {
    const out = transformAppShellHtml(BASE_HTML, {
      mode: 'prerender',
      prerenderHtml: '<main class="hero"><h1>Instant Shell</h1></main>',
      criticalCss: '.hero { color: #f8fafc; }',
      modulePreloads: [
        '/assets/entry.js',
        '/assets/chunk.js',
        '/assets/entry.js',
        'javascript:alert(1)',
      ],
    });

    assert.ok(out.includes('<div id="app"><main class="hero"><h1>Instant Shell</h1></main></div>'));
    assert.ok(out.includes('<style id="build-once-app-shell-css">\n.hero { color: #f8fafc; }\n</style>'));
    assert.ok(out.includes('<link rel="modulepreload" href="/assets/entry.js" />'));
    assert.ok(out.includes('<link rel="modulepreload" href="/assets/chunk.js" />'));
    assert.equal(out.match(/rel="modulepreload"/g)?.length, 2);
    assert.equal(out.includes('data-boot-shell'), false);
    assert.equal(out.includes('buildOnceBootReveal'), false);
  });

  it('delayed mode injects :not(:defined), boot shell CSS, delayed boot shell markup, theme script, and modulepreloads', () => {
    const htmlWithRoot = BASE_HTML.replace('id="app"', 'id="portal-root"');
    const out = transformAppShellHtml(htmlWithRoot, {
      mode: 'delayed',
      rootSelector: '#portal-root',
      label: 'Clinical Portal',
      delayMs: 200,
      accentColor: '#38d9f5',
      styleId: 'demo-critical-css',
      themeStorageKey: 'bos-demo-theme',
      modulePreloads: ['./assets/main.js'],
    });

    assert.ok(out.includes('<style id="demo-critical-css">'));
    assert.ok(out.includes(':not(:defined) { visibility: hidden; }'));
    assert.ok(out.includes('#portal-root:not([data-layout-mode])'));
    assert.ok(out.includes('animation-delay: 200ms;'));
    assert.ok(out.includes('data-boot-shell'));
    assert.ok(out.includes('Clinical Portal'));
    assert.ok(out.includes('--boot-shell-accent:#38d9f5;'));
    assert.ok(out.includes('bos-demo-theme'));
    assert.ok(out.includes('<link rel="modulepreload" href="./assets/main.js" />'));
  });

  it('canvas-only mode injects theme pre-paint styling and modulepreloads with zero overlay markup', () => {
    const out = transformAppShellHtml(BASE_HTML, {
      mode: 'canvas-only',
      themeStorageKey: 'canvas-theme',
      criticalCss: 'canvas { display: block; }',
      modulePreloads: ['/assets/webgl.js'],
    });

    assert.ok(out.includes('html[data-theme="light"]'));
    assert.ok(out.includes('canvas { display: block; }'));
    assert.ok(out.includes('canvas-theme'));
    assert.ok(out.includes('<link rel="modulepreload" href="/assets/webgl.js" />'));
    assert.ok(out.includes('<div id="app"></div>'));
    assert.equal(out.includes('data-boot-shell'), false);
  });

  it('inserts fallback mount root before </body> when target root element is absent and skips duplicate preloads', () => {
    const htmlNoRoot = '<html><head><link rel="modulepreload" href="/assets/a.js" /></head><body></body></html>';
    const out = transformAppShellHtml(htmlNoRoot, {
      mode: 'delayed',
      rootSelector: '#custom-root',
      label: 'Custom',
      modulePreloads: ['/assets/a.js', '/assets/b.js'],
    });

    assert.ok(out.includes('<div id="custom-root"><div class="build-once-boot-shell"'));
    assert.equal(out.match(/href="\/assets\/a\.js"/g)?.length, 1);
    assert.ok(out.includes('href="/assets/b.js"'));
  });

  it('rejects empty HTML, unsupported mode, invalid ids, missing prerenderHtml, and missing root/body', () => {
    assert.throws(() => transformAppShellHtml('   ', { mode: 'canvas-only' }), /non-empty HTML/);
    const invalidModeOptions: Parameters<typeof transformAppShellHtml>[1] = JSON.parse('{"mode":"invalid"}');
    assert.throws(
      () => transformAppShellHtml(BASE_HTML, invalidModeOptions),
      /Unsupported app shell mode/,
    );
    assert.throws(
      () => transformAppShellHtml(BASE_HTML, { mode: 'delayed', rootSelector: 'bad id!' }),
      /Invalid rootSelector/,
    );
    assert.throws(
      () => transformAppShellHtml(BASE_HTML, { mode: 'delayed', styleId: '1bad' }),
      /Invalid styleId/,
    );
    assert.throws(
      () => transformAppShellHtml(BASE_HTML, { mode: 'prerender' }),
      /requires non-empty prerenderHtml/,
    );
    assert.throws(
      () => transformAppShellHtml('<div>no body or root</div>', { mode: 'delayed' }),
      /mount root "#app" and <\/body> tag are missing/,
    );
    assert.throws(
      () => transformAppShellHtml(BASE_HTML, { mode: 'delayed', cspNonce: 'bad nonce"<>' }),
      /Invalid cspNonce/,
    );
  });

  it('injects cspNonce onto script and style tags and emits manifest.webmanifest with crossorigin="use-credentials"', () => {
    const out = transformAppShellHtml(BASE_HTML, {
      mode: 'delayed',
      themeStorageKey: 'app-theme',
      cspNonce: 'nonce-abc123+/=',
      manifestHref: '/pr-42/app/manifest.webmanifest',
      manifestCrossOrigin: 'use-credentials',
      modulePreloads: ['/pr-42/app/assets/entry.js'],
    });

    assert.ok(out.includes('<script nonce="nonce-abc123+/=">'));
    assert.ok(out.includes('<style id="build-once-app-shell-css" nonce="nonce-abc123+/=">'));
    assert.ok(
      out.includes('<link rel="manifest" href="/pr-42/app/manifest.webmanifest" crossorigin="use-credentials" />'),
    );
    assert.ok(out.includes('<link rel="modulepreload" href="/pr-42/app/assets/entry.js" />'));
  });

  it('skips duplicate or unsafe manifestHref values', () => {
    const existing = BASE_HTML.replace(
      '</head>',
      '<link rel="manifest" href="/pr-42/app/manifest.webmanifest" crossorigin="use-credentials" /></head>',
    );
    const deduped = transformAppShellHtml(existing, {
      mode: 'canvas-only',
      manifestHref: '/pr-42/app/manifest.webmanifest',
      manifestCrossOrigin: 'use-credentials',
    });
    assert.equal(deduped.match(/rel="manifest"/g)?.length, 1);

    const unsafe = transformAppShellHtml(BASE_HTML, {
      mode: 'canvas-only',
      manifestHref: 'javascript:alert(1)',
    });
    assert.equal(unsafe.includes('rel="manifest"'), false);
  });
});
