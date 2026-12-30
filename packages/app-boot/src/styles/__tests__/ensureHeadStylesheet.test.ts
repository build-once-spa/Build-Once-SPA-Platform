import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ensureHeadStylesheet,
  type HeadStylesheetDocumentLike,
  type HeadStylesheetElementLike,
} from '../ensureHeadStylesheet.ts';

const createMockDocument = (): {
  doc: HeadStylesheetDocumentLike;
  appended: HeadStylesheetElementLike[];
} => {
  const byId = new Map<string, HeadStylesheetElementLike>();
  const appended: HeadStylesheetElementLike[] = [];

  const doc: HeadStylesheetDocumentLike = {
    head: {
      appendChild: (node) => {
        appended.push(node);
        if (node.id) byId.set(node.id, node);
        return node;
      },
    },
    getElementById: (id) => byId.get(id) ?? null,
    createElement: () => ({ id: '', textContent: null }),
  };

  return { doc, appended };
};

describe('app-boot/styles ensureHeadStylesheet', () => {
  it('is SSR-safe when document is undefined or doc.head is null', () => {
    assert.doesNotThrow(() => ensureHeadStylesheet('ssr-id', 'body{}'));
    const noHeadDoc: HeadStylesheetDocumentLike = {
      head: null,
      getElementById: () => null,
      createElement: () => ({ id: '', textContent: null }),
    };
    assert.doesNotThrow(() => ensureHeadStylesheet('no-head', 'body{}', noHeadDoc));
  });

  it('injects <style> once into head and stays idempotent on repeat calls', () => {
    const { doc, appended } = createMockDocument();

    ensureHeadStylesheet('bos-reset', 'body{margin:0}', doc);
    ensureHeadStylesheet('bos-reset', 'body{margin:99px}', doc);
    ensureHeadStylesheet('', 'body{}', doc);

    assert.equal(appended.length, 1);
    assert.equal(appended[0]?.id, 'bos-reset');
    assert.equal(appended[0]?.textContent, 'body{margin:0}');
  });
});
