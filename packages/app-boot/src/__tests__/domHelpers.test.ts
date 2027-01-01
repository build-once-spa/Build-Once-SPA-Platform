import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveTargetDocument } from '../index.ts';

describe('app-boot domHelpers', () => {
  it('returns null in SSR/Node when getter is omitted and document is undefined', () => {
    assert.equal(resolveTargetDocument(undefined, undefined), null);
    assert.equal(resolveTargetDocument(undefined, { mode: 'ssr' }), null);
  });

  it('invokes getter(env) when provided', () => {
    const fakeDoc = { title: 'Custom' } as Document;
    const env = { doc: fakeDoc };
    assert.equal(resolveTargetDocument((e) => e.doc, env), fakeDoc);
    assert.equal(resolveTargetDocument(() => null, env), null);
  });

  it('falls back to globalThis.document when defined and getter is omitted', () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
    const fakeDoc = { title: 'Global' } as Document;
    Object.defineProperty(globalThis, 'document', {
      value: fakeDoc,
      configurable: true,
      writable: true,
    });
    try {
      assert.equal(resolveTargetDocument(undefined, undefined), fakeDoc);
    } finally {
      if (descriptor) {
        Object.defineProperty(globalThis, 'document', descriptor);
      } else {
        Reflect.deleteProperty(globalThis, 'document');
      }
    }
  });
});
