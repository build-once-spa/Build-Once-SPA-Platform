import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkReflectAnyEscape } from '../reflectEscapeCheck.ts';

describe('checkReflectAnyEscape', () => {
  it('flags Reflect.get({ ... }), const holder: object =, and missing HTMLElementTagNameMap', () => {
    const src = [
      "const v = Reflect.get({ a: 1 }, 'a');",
      'const holder: object = { el: 1 };',
      "customElements.define('sbc-demo', class extends HTMLElement {});",
      'export { v, holder };',
    ].join('\n');
    const sf = ts.createSourceFile('src/demo.ts', src, ts.ScriptTarget.Latest, true);
    const hits = checkReflectAnyEscape(ts, sf, src, 'src/demo.ts', {
      isTest: false,
      inPlatform: false,
      allowCast: false,
    });
    assert.equal(hits.length, 3);
    assert.ok(hits[0]?.includes('RFC-001-NO-REFLECT-ANY-ESCAPE'));
    assert.ok(hits[1]?.includes('object-typed widening wrapper'));
    assert.ok(hits[2]?.includes('HTMLElementTagNameMap'));
  });

  it('passes clean typed elements with HTMLElementTagNameMap and skips domGuards/platform/tests', () => {
    const clean = [
      'declare global { interface HTMLElementTagNameMap { "sbc-demo": SbcDemo; } }',
      'class SbcDemo extends HTMLElement {}',
      "customElements.define('sbc-demo', SbcDemo);",
    ].join('\n');
    const sfClean = ts.createSourceFile('src/demo.ts', clean, ts.ScriptTarget.Latest, true);
    assert.deepEqual(
      checkReflectAnyEscape(ts, sfClean, clean, 'src/demo.ts', {
        isTest: false,
        inPlatform: false,
        allowCast: false,
      }),
      [],
    );

    const dirty = "export const x = Reflect.get({ a: 1 }, 'a');";
    const sfDirty = ts.createSourceFile('src/domGuards.ts', dirty, ts.ScriptTarget.Latest, true);
    assert.deepEqual(
      checkReflectAnyEscape(ts, sfDirty, dirty, 'src/domGuards.ts', {
        isTest: false,
        inPlatform: false,
        allowCast: false,
      }),
      [],
    );
  });
});
