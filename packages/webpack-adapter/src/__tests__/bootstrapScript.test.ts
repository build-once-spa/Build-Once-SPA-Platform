import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import {
  DEFAULT_WEBPACK_RESOLVER_GLOBAL,
  assertSafeWebpackIdentifier,
  createWebpackRuntimeBootstrapScript,
} from '../bootstrapScript.ts';

describe('webpack-adapter bootstrapScript', () => {
  it('validates JavaScript identifiers and rejects unsafe resolver names', () => {
    assert.equal(assertSafeWebpackIdentifier(DEFAULT_WEBPACK_RESOLVER_GLOBAL), DEFAULT_WEBPACK_RESOLVER_GLOBAL);
    assert.throws(() => assertSafeWebpackIdentifier('99invalid'), /Invalid resolverGlobalName/);
    assert.throws(() => assertSafeWebpackIdentifier('bad;inject()'), /Invalid resolverGlobalName/);
  });

  it('sets __BUILD_ONCE_BASE_PATH__, __webpack_public_path__, resolver, and <base> on hosted and packaged runtimes', () => {
    const run = (protocol: string, pathname: string, metaContent: string | null = null) => {
      const inserted: Array<Record<string, string>> = [];
      const win: Record<string, unknown> = {
        location: { protocol, pathname },
        document: {
          head: {
            firstChild: null,
            insertBefore(el: { attrs: Record<string, string> }) {
              inserted.push(el.attrs);
            },
          },
          querySelector(sel: string) {
            if (sel.startsWith('meta[') && metaContent !== null) {
              return { getAttribute: () => metaContent };
            }
            return null;
          },
          createElement() {
            const attrs: Record<string, string> = {};
            return {
              attrs,
              setAttribute(k: string, v: string) {
                attrs[k] = v;
              },
            };
          },
        },
      };

      const script = createWebpackRuntimeBootstrapScript();
      vm.runInNewContext(script, { window: win, self: win });
      return { win, inserted };
    };

    const hosted = run('https:', '/previews/pr-42/settings');
    assert.equal(hosted.win['__BUILD_ONCE_BASE_PATH__'], '/previews/pr-42');
    assert.equal(hosted.win['__webpack_public_path__'], '/previews/pr-42/');
    assert.equal(hosted.inserted[0]?.['href'], '/previews/pr-42/');

    const packaged = run('file:', '/opt/apps/tv/index.html');
    assert.equal(packaged.win['__BUILD_ONCE_BASE_PATH__'], '/');
    assert.equal(packaged.win['__webpack_public_path__'], './');
    assert.equal(packaged.inserted.length, 0);
  });
});
