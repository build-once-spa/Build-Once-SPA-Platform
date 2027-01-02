import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createRuntimeBasePathPlugin,
  getVueRouterBase,
  RUNTIME_BASE_PATH_KEY,
  useRuntimeBasePath,
} from '../plugin.ts';

describe('vue-adapter plugin', () => {
  it('provides runtime base-path API and helper properties during Vue plugin install', () => {
    const provided = new Map<unknown, unknown>();
    const fakeApp = {
      config: { globalProperties: {} as Record<string, unknown> },
      provide(key: unknown, value: unknown) {
        provided.set(key, value);
      },
    };

    const plugin = createRuntimeBasePathPlugin({ pathname: '/portal/orders' });
    const install = plugin.install;
    assert.equal(typeof install, 'function');
    if (install) {
      Reflect.apply(install, plugin, [fakeApp]);
    }

    const injected = provided.get(RUNTIME_BASE_PATH_KEY);
    assert.ok(injected && typeof injected === 'object');
    assert.equal(typeof fakeApp.config.globalProperties['$basePath'], 'string');
    assert.equal(typeof fakeApp.config.globalProperties['$assetUrl'], 'function');
  });

  it('falls back to live snapshot in useRuntimeBasePath and normalizes Vue Router base', () => {
    const originalWarn = console.warn;
    console.warn = () => { };
    try {
      const api = useRuntimeBasePath({ pathname: '/bio/viewer' });
      assert.equal(typeof api.basePath, 'string');
      assert.equal(api.assetUrl('assets/logo.svg').endsWith('/assets/logo.svg'), true);
      assert.equal(api.redirectUrl('/login', 'https://app.example.test').startsWith('https://app.example.test'), true);
      assert.equal(typeof getVueRouterBase({ pathname: '/defense/live' }), 'string');
    } finally {
      console.warn = originalWarn;
    }
  });
});
