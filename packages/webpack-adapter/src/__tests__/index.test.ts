import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BuildOnceSpaWebpackPlugin,
  transformWebpackHtmlAssets,
  transformWebpackHtmlDocument,
} from '../index.ts';
import type {
  WebpackAssetSourceLike,
  WebpackCompilationLike,
  WebpackCompilerLike,
} from '../index.ts';

const SAMPLE_HTML = `<!doctype html>
<html>
  <head><title>Webpack App</title><script defer src="./assets/main.1234abcd.js"></script></head>
  <body><div id="app"></div></body>
</html>`;

function createMockCompiler(
  initialAssets: Record<string, string>,
  options: { withRawSource?: boolean; withUpdateAsset?: boolean } = {},
) {
  const assets: Record<string, WebpackAssetSourceLike | undefined> = {};
  for (const [k, v] of Object.entries(initialAssets)) {
    assets[k] = { source: () => v };
  }

  let compilationCallback: ((c: WebpackCompilationLike) => void) | undefined;
  let processAssetsCallback: ((a: Record<string, WebpackAssetSourceLike | undefined>) => void) | undefined;
  let tappedStage: number | undefined;

  class MockRawSource implements WebpackAssetSourceLike {
    private readonly value: string;
    constructor(value: string) {
      this.value = value;
    }
    source(): string {
      return this.value;
    }
  }

  const compilation: WebpackCompilationLike = {
    assets,
    hooks: {
      processAssets: {
        tap(tapOpts, fn) {
          tappedStage = typeof tapOpts === 'string' ? undefined : tapOpts.stage;
          processAssetsCallback = fn;
        },
      },
    },
    ...(options.withUpdateAsset !== false
      ? {
          updateAsset(file: string, next: WebpackAssetSourceLike) {
            assets[file] = next;
          },
        }
      : {}),
  };

  const compiler: WebpackCompilerLike = {
    ...(options.withRawSource
      ? {
          webpack: {
            Compilation: { PROCESS_ASSETS_STAGE_SUMMARIZE: 2000 },
            sources: { RawSource: MockRawSource },
          },
        }
      : {}),
    hooks: {
      thisCompilation: {
        tap(_name, fn) {
          compilationCallback = fn;
        },
      },
    },
  };

  return {
    compiler,
    assets,
    run() {
      compilationCallback?.(compilation);
      processAssetsCallback?.(assets);
      return { tappedStage };
    },
  };
}

describe('webpack-adapter BuildOnceSpaWebpackPlugin', () => {
  it('transforms emitted HTML assets in processAssets with HtmlWebpackPlugin RawSource or standalone assets', () => {
    const mockWithRaw = createMockCompiler(
      {
        'index.html': SAMPLE_HTML,
        'assets/main.1234abcd.js': 'console.log("ok");',
      },
      { withRawSource: true },
    );

    const plugin = new BuildOnceSpaWebpackPlugin({
      appShell: {
        mode: 'delayed',
        label: 'Webpack Delayed',
        delayMs: 180,
      },
    });
    plugin.apply(mockWithRaw.compiler);
    const { tappedStage } = mockWithRaw.run();

    assert.equal(tappedStage, 2000);
    const outHtml = String(mockWithRaw.assets['index.html']?.source());
    assert.ok(outHtml.includes('data-build-once-bootstrap="true"'));
    assert.ok(outHtml.includes('__webpack_public_path__'));
    assert.ok(outHtml.includes('data-boot-shell'));
    assert.ok(outHtml.includes('Webpack Delayed'));
    assert.ok(outHtml.includes('<link rel="modulepreload" href="./assets/main.1234abcd.js" />'));
    assert.equal(String(mockWithRaw.assets['assets/main.1234abcd.js']?.source()), 'console.log("ok");');
  });

  it('works without HtmlWebpackPlugin updateAsset/RawSource and supports prerender and canvas-only modes', () => {
    const mockPlain = createMockCompiler(
      { 'index.html': SAMPLE_HTML },
      { withRawSource: false, withUpdateAsset: false },
    );
    const plugin = new BuildOnceSpaWebpackPlugin({
      appShell: {
        mode: 'prerender',
        prerenderHtml: '<header>Prerendered Header</header>',
        criticalCss: 'header { font-weight: 600; }',
      },
    });
    plugin.apply(mockPlain.compiler);
    mockPlain.run();

    const prerenderHtml = String(mockPlain.assets['index.html']?.source());
    assert.ok(prerenderHtml.includes('<div id="app"><header>Prerendered Header</header></div>'));
    assert.ok(prerenderHtml.includes('header { font-weight: 600; }'));
    assert.equal(prerenderHtml.includes('data-boot-shell'), false);

    const canvasOut = transformWebpackHtmlDocument(SAMPLE_HTML, {
      injectBootstrap: false,
      appShell: { mode: 'canvas-only', themeStorageKey: 'wp-theme' },
    });
    assert.ok(canvasOut.includes('wp-theme'));
    assert.equal(canvasOut.includes('data-build-once-bootstrap'), false);
    assert.equal(canvasOut.includes('data-boot-shell'), false);
  });

  it('idempotently preserves already-bootstrapped HTML and rejects invalid resolverGlobalName', () => {
    const once = transformWebpackHtmlDocument(SAMPLE_HTML);
    const twice = transformWebpackHtmlDocument(once);
    assert.equal(once.match(/data-build-once-bootstrap/g)?.length, 1);
    assert.equal(twice.match(/data-build-once-bootstrap/g)?.length, 1);

    assert.throws(() => new BuildOnceSpaWebpackPlugin({ resolverGlobalName: '123-bad' }));

    const changed = transformWebpackHtmlAssets({
      assets: { 'nested/frame.html': { source: () => SAMPLE_HTML } },
      hooks: { processAssets: { tap() {} } },
    });
    assert.deepEqual(changed, ['nested/frame.html']);
  });
});
