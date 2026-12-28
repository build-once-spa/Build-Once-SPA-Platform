import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import {
  buildOnceSpaVitePlugin,
  createRenderBuiltUrl,
  createViteRuntimeBootstrapScript,
  installViteAssetResolver,
} from '../index.ts';
import type { BuildOnceVitePluginOptions } from '../index.ts';
import type { GlobalRuntimeLike } from '@build-once-spa/runtime-base-path';

interface MockDomNode {
  tag: string;
  attrs: Record<string, string>;
  setAttribute(k: string, v: string): void;
  getAttribute(k: string): string | undefined;
}

interface MockSandboxWindow {
  location: { protocol: string; pathname: string };
  document: {
    head: {
      firstChild: MockDomNode | null;
      insertBefore(node: MockDomNode): void;
    };
    querySelector(selector: string): { getAttribute(): string | null } | MockDomNode | null;
    createElement(tag: string): MockDomNode;
  };
  __BUILD_ONCE_BASE_PATH__?: string;
  __BUILD_ONCE_RESOLVE_ASSET__?: (assetPath: string) => string;
}

interface RunBootstrapOptions {
  protocol?: string;
  pathname?: string;
  metaContent?: string | null;
  predefinedBasePath?: string;
  pluginOptions?: BuildOnceVitePluginOptions;
}

function runBootstrapInSandbox({
  protocol = 'https:',
  pathname = '/',
  metaContent = null,
  predefinedBasePath = undefined,
  pluginOptions = {},
}: RunBootstrapOptions = {}) {
  const insertedNodes: MockDomNode[] = [];
  const head: MockSandboxWindow['document']['head'] = {
    firstChild: null,
    insertBefore(node: MockDomNode) {
      insertedNodes.unshift(node);
      this.firstChild = node;
    },
  };
  const doc: MockSandboxWindow['document'] = {
    head,
    querySelector(selector: string) {
      if (selector.startsWith('meta[') && metaContent !== null) {
        return { getAttribute: () => metaContent };
      }
      if (selector === 'base') {
        return insertedNodes.find((n) => n.tag === 'base') ?? null;
      }
      return null;
    },
    createElement(tag: string) {
      const attrs: Record<string, string> = {};
      return {
        tag,
        attrs,
        setAttribute(k: string, v: string) {
          attrs[k] = v;
        },
        getAttribute(k: string) {
          return attrs[k];
        },
      };
    },
  };

  const win: MockSandboxWindow = {
    location: { protocol, pathname },
    document: doc,
  };
  if (predefinedBasePath !== undefined) {
    win.__BUILD_ONCE_BASE_PATH__ = predefinedBasePath;
  }

  const script = createViteRuntimeBootstrapScript(pluginOptions);
  vm.runInNewContext(script, { window: win, self: win });

  return { win, insertedNodes };
}

test('buildOnceSpaVitePlugin configures relative base, experimental.renderBuiltUrl, and head-prepend bootstrap', () => {
  const plugin = buildOnceSpaVitePlugin();
  assert.equal(plugin.name, 'build-once-spa-runtime-base-path');

  const cfg = plugin.config();
  assert.equal(cfg.base, './');
  assert.equal(typeof cfg.experimental.renderBuiltUrl, 'function');

  // JS chunks use runtime resolution expression
  const jsRes = cfg.experimental.renderBuiltUrl('assets/Details-abc123.js', {
    hostId: 'assets/index.js',
    hostType: 'js',
    type: 'asset',
    ssr: false,
  });
  assert.ok(jsRes && typeof jsRes === 'object' && 'runtime' in jsRes && typeof jsRes.runtime === 'string');
  assert.match(jsRes.runtime, /__BUILD_ONCE_RESOLVE_ASSET__/);
  assert.match(jsRes.runtime, /assets\/Details-abc123\.js/);

  // CSS and HTML stay relative (paired with stylesheet dir and <base> tag)
  assert.deepEqual(
    cfg.experimental.renderBuiltUrl('assets/font.woff2', {
      hostId: 'assets/index.css',
      hostType: 'css',
      type: 'asset',
      ssr: false,
    }),
    { relative: true },
  );
  assert.deepEqual(
    cfg.experimental.renderBuiltUrl('assets/index.js', {
      hostId: 'index.html',
      hostType: 'html',
      type: 'asset',
      ssr: false,
    }),
    { relative: true },
  );

  const htmlResult = plugin.transformIndexHtml(
    '<html><head><script type="module" crossorigin src="./assets/app.Ab12Cd34.js"></script><link rel="stylesheet" crossorigin href="./assets/app.Xy98Zw76.css"></head><body></body></html>',
  );
  assert.equal(htmlResult.tags.length, 1);
  const firstTag = htmlResult.tags[0];
  assert.ok(firstTag);
  assert.equal(firstTag.tag, 'script');
  assert.equal(firstTag.injectTo, 'head-prepend');
  assert.match(firstTag.children || '', /__BUILD_ONCE_RESOLVE_ASSET__/);
  assert.equal(
    htmlResult.html.includes('src="./assets/app.Ab12Cd34.js"'),
    false,
    'Must rewrite static relative module script so Chromium preload scanner cannot 404 on deep subpaths',
  );
  assert.match(htmlResult.html, /window\.__BUILD_ONCE_RESOLVE_ASSET__\("assets\/app\.Ab12Cd34\.js"\)/);
  assert.match(htmlResult.html, /window\.__BUILD_ONCE_RESOLVE_ASSET__\("assets\/app\.Xy98Zw76\.css"\)/);
});

test('Vite bootstrap script resolves root, PR preview deep links, pinned releases, and injects <base>', () => {
  const root = runBootstrapInSandbox({ pathname: '/items/99' });
  assert.equal(root.win.__BUILD_ONCE_BASE_PATH__, '/');
  assert.equal(root.win.__BUILD_ONCE_RESOLVE_ASSET__?.('assets/app.js'), '/assets/app.js');
  assert.equal(root.insertedNodes[0]?.attrs['href'], '/');

  const preview = runBootstrapInSandbox({ pathname: '/previews/pr-142/items/99' });
  assert.equal(preview.win.__BUILD_ONCE_BASE_PATH__, '/previews/pr-142');
  assert.equal(
    preview.win.__BUILD_ONCE_RESOLVE_ASSET__?.('assets/Details.js'),
    '/previews/pr-142/assets/Details.js',
  );
  assert.equal(
    preview.win.__BUILD_ONCE_RESOLVE_ASSET__?.('https://cdn.example.com/sdk.js'),
    'https://cdn.example.com/sdk.js',
  );
  assert.equal(preview.insertedNodes[0]?.attrs['href'], '/previews/pr-142/');

  const release = runBootstrapInSandbox({ pathname: '/releases/v2.5.0-rc1/watch/7' });
  assert.equal(release.win.__BUILD_ONCE_BASE_PATH__, '/releases/v2.5.0-rc1');
  assert.equal(release.insertedNodes[0]?.attrs['href'], '/releases/v2.5.0-rc1/');
});

test('Vite bootstrap script supports packaged Smart TV file:// fallback and sanitizes unsafe overrides', () => {
  const packaged = runBootstrapInSandbox({
    protocol: 'file:',
    pathname: '/opt/usr/home/owner/apps_rw/com.example.tv/index.html',
  });
  assert.equal(packaged.win.__BUILD_ONCE_BASE_PATH__, '/');
  assert.equal(
    packaged.win.__BUILD_ONCE_RESOLVE_ASSET__?.('assets/Details.js'),
    './assets/Details.js',
  );
  // Must NOT inject <base href="/"> on packaged file:// TV containers
  assert.equal(packaged.insertedNodes.length, 0);

  // Open-redirect sanitization on unsafe global override
  const unsafe = runBootstrapInSandbox({
    pathname: '/previews/pr-142/',
    predefinedBasePath: '//evil.example/steal',
  });
  assert.equal(unsafe.win.__BUILD_ONCE_BASE_PATH__, '/');
  assert.equal(unsafe.insertedNodes[0]?.attrs['href'], '/');

  // Reject invalid JS identifier for resolverGlobalName
  assert.throws(() => createRenderBuiltUrl({ resolverGlobalName: '123-bad' }));
});

test('installViteAssetResolver wires runtime resolver onto custom global for hosted and packaged modes', () => {
  const hostedGlobal: GlobalRuntimeLike = {
    location: { protocol: 'https:', pathname: '/previews/pr-77/settings' },
  };
  const resolveHosted = installViteAssetResolver({ runtimeGlobal: hostedGlobal });
  assert.equal(resolveHosted('assets/chunk.js'), '/previews/pr-77/assets/chunk.js');
  assert.equal(hostedGlobal.__BUILD_ONCE_BASE_PATH__, '/previews/pr-77');

  const tvGlobal = {
    location: { protocol: 'file:', pathname: '/opt/usr/apps/tv/index.html' },
  };
  const resolveTv = installViteAssetResolver({ runtimeGlobal: tvGlobal });
  assert.equal(resolveTv('assets/chunk.js'), './assets/chunk.js');
});

test('buildOnceSpaVitePlugin applies appShell prerender, delayed, and canvas-only modes with modulepreload extraction', () => {
  const prodHtml =
    '<!doctype html><html><head><title>App</title><link rel="modulepreload" crossorigin href="./assets/vendor.11223344.js" /><script type="module" crossorigin src="./assets/app.Ab12Cd34.js"></script></head><body><div id="app"></div></body></html>';

  const prerenderPlugin = buildOnceSpaVitePlugin({
    appShell: {
      mode: 'prerender',
      prerenderHtml: '<section>Instant 0ms FCP</section>',
      criticalCss: 'body { margin: 0; }',
      modulePreloads: ['/assets/extra.js'],
    },
  });
  const prerenderRes = prerenderPlugin.transformIndexHtml(prodHtml);
  assert.ok(prerenderRes.html.includes('<div id="app"><section>Instant 0ms FCP</section></div>'));
  assert.ok(prerenderRes.html.includes('body { margin: 0; }'));
  assert.ok(prerenderRes.html.includes('<link rel="modulepreload" href="/assets/extra.js" />'));
  assert.match(prerenderRes.html, /l\.rel='modulepreload';l\.href=window\.__BUILD_ONCE_RESOLVE_ASSET__\("assets\/vendor\.11223344\.js"\)/);
  assert.match(prerenderRes.html, /l\.rel='modulepreload';l\.href=window\.__BUILD_ONCE_RESOLVE_ASSET__\("assets\/app\.Ab12Cd34\.js"\)/);
  assert.equal(prerenderRes.html.includes('data-boot-shell'), false);

  const delayedPlugin = buildOnceSpaVitePlugin({
    appShell: {
      mode: 'delayed',
      rootSelector: '#app',
      label: 'Vite Delayed Demo',
      delayMs: 180,
      accentColor: '#38d9f5',
      styleId: 'demo-critical-css',
      themeStorageKey: 'bos-demo-theme',
    },
  });
  const delayedRes = delayedPlugin.transformIndexHtml(prodHtml);
  assert.ok(delayedRes.html.includes('<style id="demo-critical-css">'));
  assert.ok(delayedRes.html.includes(':not(:defined)'));
  assert.ok(delayedRes.html.includes('data-boot-shell'));
  assert.ok(delayedRes.html.includes('Vite Delayed Demo'));
  assert.ok(delayedRes.html.includes('bos-demo-theme'));

  const canvasPlugin = buildOnceSpaVitePlugin({
    appShell: {
      mode: 'canvas-only',
      themeStorageKey: 'canvas-theme',
    },
  });
  const canvasRes = canvasPlugin.transformIndexHtml(prodHtml);
  assert.ok(canvasRes.html.includes('html[data-theme="light"]'));
  assert.ok(canvasRes.html.includes('canvas-theme'));
  assert.ok(canvasRes.html.includes('<div id="app"></div>'));
  assert.equal(canvasRes.html.includes('data-boot-shell'), false);
});
