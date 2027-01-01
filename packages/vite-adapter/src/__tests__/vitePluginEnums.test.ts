import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  VITE_HTML_INJECT_TO,
  VITE_PLUGIN_ENFORCE,
  isViteHtmlInjectTo,
  isVitePluginEnforce,
} from '../vitePluginEnums.ts';

describe('vite-adapter vitePluginEnums', () => {
  it('validates Vite HTML injectTo and plugin enforce values with frozen enums', () => {
    assert.equal(Object.isFrozen(VITE_HTML_INJECT_TO), true);
    assert.equal(Object.isFrozen(VITE_PLUGIN_ENFORCE), true);
    assert.equal(isViteHtmlInjectTo('head'), true);
    assert.equal(isViteHtmlInjectTo('head-prepend'), true);
    assert.equal(isViteHtmlInjectTo('body-prepend'), true);
    assert.equal(isViteHtmlInjectTo('footer'), false);
    assert.equal(isVitePluginEnforce('pre'), true);
    assert.equal(isVitePluginEnforce('post'), true);
    assert.equal(isVitePluginEnforce('during'), false);
  });
});
