import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setWebpackPublicPath } from '../webpackPublicPath.ts';

describe('runtime-base-path webpackPublicPath', () => {
  it('writes hosted subpath publicPath onto explicit runtime global', () => {
    const runtimeGlobal: { __webpack_public_path__?: string; location?: { pathname: string; protocol: string } } = {
      location: { protocol: 'https:', pathname: '/previews/pr-99/home' },
    };
    const publicPath = setWebpackPublicPath({ runtimeGlobal });
    assert.equal(publicPath, '/previews/pr-99/');
    assert.equal(runtimeGlobal.__webpack_public_path__, '/previews/pr-99/');
  });

  it('sets relative ./ publicPath for packaged Smart TV containers and explicit basePath', () => {
    const tvGlobal: { __webpack_public_path__?: string } = {};
    assert.equal(setWebpackPublicPath({
      runtimeGlobal: tvGlobal,
      protocol: 'file:',
      basePath: '/ignored',
    }), './');
    assert.equal(tvGlobal.__webpack_public_path__, './');

    assert.equal(setWebpackPublicPath({ basePath: '/custom/mount' }), '/custom/mount/');
  });
});
