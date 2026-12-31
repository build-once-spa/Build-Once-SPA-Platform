import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkPrematureRouteAttributeFlip } from '../routeAttributeCheck.ts';

describe('checkPrematureRouteAttributeFlip', () => {
  it('flags data-active-view, data-layout-variant, and data-panel setAttribute calls before await', () => {
    const sf = ts.createSourceFile(
      'route.ts',
      `export async function go(el: HTMLElement) {
        el.setAttribute('data-panel', 'details');
        await fetch('/api');
      }`,
      ts.ScriptTarget.Latest,
      true,
    );
    const hits = checkPrematureRouteAttributeFlip(ts, sf, 'route.ts');
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /data-panel/);
  });

  it('passes when route attributes are committed after await', () => {
    const sf = ts.createSourceFile(
      'route.ts',
      `export async function go(el: HTMLElement) {
        await fetch('/api');
        el.setAttribute('data-panel', 'details');
      }`,
      ts.ScriptTarget.Latest,
      true,
    );
    assert.deepEqual(checkPrematureRouteAttributeFlip(ts, sf, 'route.ts'), []);
  });
});
