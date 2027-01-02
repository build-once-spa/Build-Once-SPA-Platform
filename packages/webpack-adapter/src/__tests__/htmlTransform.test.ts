import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  transformWebpackHtmlAssets,
  transformWebpackHtmlDocument,
} from '../htmlTransform.ts';

const SAMPLE_HTML = `<!doctype html>
<html>
  <head><title>App</title><script defer src="./assets/main.js"></script></head>
  <body><div id="app"></div></body>
</html>`;

describe('webpack-adapter htmlTransform', () => {
  it('injects bootstrap script and appShell modes into HTML documents idempotently', () => {
    const out = transformWebpackHtmlDocument(SAMPLE_HTML, {
      appShell: { mode: 'canvas-only', themeStorageKey: 'wp-theme' },
    });

    assert.ok(out.includes('data-build-once-bootstrap="true"'));
    assert.ok(out.includes('wp-theme'));
    assert.ok(out.includes('<link rel="modulepreload" href="./assets/main.js" />'));
    assert.equal(transformWebpackHtmlDocument(out).match(/data-build-once-bootstrap/g)?.length, 1);
  });

  it('transforms matching HTML assets on a compilation object', () => {
    const changed = transformWebpackHtmlAssets({
      assets: {
        'index.html': { source: () => SAMPLE_HTML },
        'bundle.js': { source: () => 'console.log(1);' },
      },
      hooks: { processAssets: { tap() { } } },
    });

    assert.deepEqual(changed, ['index.html']);
  });
});
