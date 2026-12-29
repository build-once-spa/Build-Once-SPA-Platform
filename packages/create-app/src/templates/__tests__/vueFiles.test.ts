import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildVueFiles } from '#create-app/templates/vueFiles';

describe('vueFiles', () => {
  it('generates thin Vue 3 SPA shell files', () => {
    const files = buildVueFiles({
      appName: 'vue-demo',
      framework: 'vue',
      bundler: 'vite',
      deploy: 'none',
      governance: 'strict',
      agentic: 'none',
    });
    const paths = files.map((f) => f.path);
    assert.ok(paths.includes('src/App.vue'));
    assert.ok(paths.includes('src/shims-vue.d.ts'));
  });
});
