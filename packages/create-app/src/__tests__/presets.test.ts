import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LIVING_TEMPLATE_PRESETS, resolveScaffoldOptions } from '#create-app/presets';

describe('presets', () => {
  it('defines all three living template presets', () => {
    assert.deepEqual(Object.keys(LIVING_TEMPLATE_PRESETS).sort(), [
      'template-spa-react',
      'template-spa-vue',
      'template-spa-zero-dep',
    ]);
  });

  it('sanitizes appName through resolveScaffoldOptions', () => {
    const resolved = resolveScaffoldOptions({ framework: 'react', appName: '  My App! ' });
    assert.equal(resolved.appName, 'my-app');
  });
});
