import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BIO_IMAGING_STYLES } from '../bioStyles.ts';

describe('examples/bio-imaging shared/styles bioStyles', () => {
  it('composes bio base styles with shared display, dogfood, and light-theme styles', () => {
    assert.ok(BIO_IMAGING_STYLES.includes('.bio-split-grid'));
    assert.ok(BIO_IMAGING_STYLES.includes(':root[data-theme="light"]'));
  });
});
