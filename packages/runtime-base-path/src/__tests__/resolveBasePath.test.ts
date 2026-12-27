import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getRuntimeBasePathSnapshot, resolveBasePath } from '../resolveBasePath.ts';

describe('runtime-base-path resolveBasePath', () => {
  it('applies resolution precedence: override > runtime global > meta tag > packaged > mountPatterns > default', () => {
    assert.equal(resolveBasePath({ override: '/forced/', runtimeGlobal: { __BUILD_ONCE_BASE_PATH__: '/global' } }), '/forced');
    assert.equal(resolveBasePath({ runtimeGlobal: { __BUILD_ONCE_BASE_PATH__: '/from-global' } }), '/from-global');
    assert.equal(
      resolveBasePath({
        runtimeGlobal: {
          document: { querySelector: () => ({ getAttribute: () => '/from-meta/' }) },
        },
        pathname: '/previews/pr-1',
      }),
      '/from-meta',
    );
    assert.equal(resolveBasePath({ protocol: 'file:', pathname: '/previews/pr-1/index.html' }), '/');
    assert.equal(resolveBasePath({ pathname: '/previews/pr-42/items/9' }), '/previews/pr-42');
    assert.equal(resolveBasePath({ pathname: '/items/9', defaultBasePath: '/fallback' }), '/fallback');
  });

  it('produces complete runtime snapshots for hosted and packaged containers', () => {
    assert.deepEqual(getRuntimeBasePathSnapshot({ pathname: '/releases/v2.0.0/watch' }), {
      basePath: '/releases/v2.0.0',
      publicPath: '/releases/v2.0.0/',
      routerBasename: '/releases/v2.0.0',
      isPackagedApp: false,
    });
    assert.deepEqual(getRuntimeBasePathSnapshot({ protocol: 'app:', pathname: '/index.html' }), {
      basePath: '/',
      publicPath: './',
      routerBasename: '',
      isPackagedApp: true,
    });
  });
});
