import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import { renderThemeInitScript } from '../renderThemeInitScript.ts';

describe('app-boot/styles renderThemeInitScript', () => {
  it('renders deterministic inline script that hydrates default or custom attribute', () => {
    const first = renderThemeInitScript('bos-theme');
    const second = renderThemeInitScript('bos-theme');
    assert.equal(first, second);
    assert.ok(first.startsWith('<script>'));
    assert.ok(first.endsWith('</script>'));

    const match = /^<script>([\s\S]*)<\/script>$/.exec(first);
    assert.ok(match?.[1]);

    const attrs = new Map<string, string>();
    const sandbox = {
      localStorage: { getItem: () => 'light' },
      window: { matchMedia: () => ({ matches: false }) },
      document: { documentElement: { setAttribute: (k: string, v: string) => attrs.set(k, v) } },
    };
    vm.runInNewContext(match[1], sandbox);
    assert.equal(attrs.get('data-theme'), 'light');

    const customHtml = renderThemeInitScript('k</script>', 'data-mode');
    assert.equal(customHtml.includes('</script></script>'), false);
    const customMatch = /^<script>([\s\S]*)<\/script>$/.exec(customHtml);
    assert.ok(customMatch?.[1]);

    const customAttrs = new Map<string, string>();
    vm.runInNewContext(customMatch[1], {
      localStorage: {
        getItem: () => {
          throw new Error('storage blocked');
        },
      },
      window: {},
      document: {
        documentElement: { setAttribute: (k: string, v: string) => customAttrs.set(k, v) },
      },
    });
    assert.equal(customAttrs.get('data-mode'), 'dark');
  });
});
