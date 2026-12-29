import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extractHtmlRefs, parseStaticImports, toPosixRel } from '../bundleGateManifest.ts';

describe('bundleGateManifest', () => {
  it('extracts module entry, preloads, and static ESM imports while ignoring dynamic import()', () => {
    const html = '<link rel="modulepreload" href="/assets/core.js"><script type="module" src="./assets/app.js"></script>';
    assert.deepEqual(extractHtmlRefs(html), {
      entrySrc: 'assets/app.js',
      preloadedHrefs: ['assets/core.js'],
    });
    assert.equal(toPosixRel('.\\assets\\app.js'), 'assets/app.js');

    const code = 'import { a } from "./core.js"; export * from "../shared/x.js"; const lazy = () => import("./lazy.js");';
    assert.deepEqual(parseStaticImports(code, 'assets/sub/app.js'), ['assets/sub/core.js', 'assets/shared/x.js']);
  });
});
