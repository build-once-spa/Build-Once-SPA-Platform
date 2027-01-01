import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BIO_LAB_LABEL_KEYS,
  DEFAULT_BIO_LAB_LABELS,
  isBioLabLabelKey,
  resolveBioLabLabel,
} from '../bioCopy.ts';

describe('bioCopy', () => {
  it('provides frozen English defaults for every BioLabLabelKey', () => {
    assert.equal(Object.isFrozen(DEFAULT_BIO_LAB_LABELS), true);
    for (const key of BIO_LAB_LABEL_KEYS) {
      assert.equal(isBioLabLabelKey(key), true);
      assert.ok(DEFAULT_BIO_LAB_LABELS[key].length > 0);
      assert.equal(resolveBioLabLabel(key), DEFAULT_BIO_LAB_LABELS[key]);
    }
  });

  it('supports optional translator overrides and rejects unknown keys', () => {
    assert.equal(isBioLabLabelKey('bio.unknown'), false);
    const translated = resolveBioLabLabel('bio.helixCanvasAria', (k) => `fr:${k}`);
    assert.equal(translated, 'fr:bio.helixCanvasAria');
  });
});
