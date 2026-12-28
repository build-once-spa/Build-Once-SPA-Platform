import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extractModulePreloadHrefs, rewriteStaticPreloadTags } from '../htmlPreloadRewrite.ts';

describe('vite-adapter htmlPreloadRewrite', () => {
  it('extracts modulepreload hrefs and relative entry module script srcs', () => {
    const html = `<html><head><link rel="modulepreload" href="./assets/vendor.js" /><script type="module" src="./assets/entry.js"></script><script type="module" src="https://cdn.example.com/ext.js"></script></head></html>`;
    assert.deepEqual(extractModulePreloadHrefs(html), ['./assets/vendor.js', './assets/entry.js']);
  });

  it('rewrites relative js, css, and modulepreload tags to invoke the runtime resolver', () => {
    const html = `<head><link rel="modulepreload" href="./assets/vendor.js" /><link rel="stylesheet" href="./assets/app.css" /><script type="module" src="./assets/app.js"></script></head>`;
    const rewritten = rewriteStaticPreloadTags(html, '__RES__');

    assert.ok(rewritten.includes('window.__RES__("assets/vendor.js")'));
    assert.ok(rewritten.includes('window.__RES__("assets/app.css")'));
    assert.ok(rewritten.includes('window.__RES__("assets/app.js")'));
    assert.equal(rewritten.includes('href="./assets/'), false);
    assert.equal(rewritten.includes('src="./assets/'), false);
  });
});
